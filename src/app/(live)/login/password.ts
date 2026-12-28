"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { getViewer } from "@/server/viewer";
import { clientIp, endSession } from "@/server/session";
import { emailHash, hitRateLimit, isLocked, recordAuthEvent } from "@/server/auth/rate-limit";
import { authClient, completeLogin, siteOrigin } from "@/server/auth/production";
import { signupDetails, modes, strongPassword, workEmail, type Mode } from "@/lib/account-validation";
import { after } from "next/server";
import { deliver, enqueue } from "@/server/mail";

const failed="Unable to continue. Check your details or try again later.";
const limited="Too many attempts. Please try again later.";

export async function authenticate(mode:Mode, _state:string, form:FormData): Promise<string> {
  if(!modes.includes(mode)) return failed;
  let next="/live";
  try {
    const viewer=mode==="change" ? await getViewer() : null;
    const parsed=workEmail.safeParse(mode==="change" ? viewer?.email : form.get("email"));
    if(!parsed.success) return "Enter a valid email address.";
    const email=parsed.data;
    const password=String(form.get("password")??"");
    const token=String(form.get("token")??"").trim();
    if(["register","reset","change"].includes(mode) && !strongPassword.safeParse(password).success)
      return "Use 12–72 bytes with an uppercase letter, a lowercase letter and a number.";
    if(mode==="register" && password!==form.get("confirmPassword"))
      return "Passwords do not match. Enter the same password twice.";
    const details=mode==="register"?signupDetails.safeParse({
      full_name:form.get("full_name"), contact_phone:form.get("contact_phone")??"", interest:form.get("interest")
    }):null;
    if(details && !details.success) return "Choose a role, add your full name and check your phone number.";
    const db=await getDb();
    const ip=await clientIp();
    if(!await hitRateLimit(db,"account:ip:"+(ip??"unknown"),40,900) ||
       !await hitRateLimit(db,"account:"+mode+":"+emailHash(email),mode==="forgot"||mode==="register"?3:8,900)) return limited;
    if(mode==="login" && await isLocked(db,email)) return failed;
    const auth=await authClient();
    if(details?.success){
      const {data,error}=await auth.signUp({email,password,options:{data:details.data}});
      if(error && !["user_already_exists","email_exists"].includes(error.code??"")) return failed;
      if(data.session) await auth.signOut({scope:"local"});
      next="/login?mode=verify&sent=1";
    }else if(mode==="forgot"){
      const {error}=await auth.resetPasswordForEmail(email);
      if(error && !["user_not_found","email_not_confirmed"].includes(error.code??"")) return failed;
      next="/login?mode=reset&sent=1";
    }else {
      if((mode==="reset" || mode==="verify") && !/^\d{6,10}$/.test(token)) return "Check your email code.";
      const result=mode==="reset"||mode==="verify"
        ? await auth.verifyOtp({email,token,type:mode==="reset"?"recovery":"signup"})
        : await auth.signInWithPassword({email,password:mode==="change"?String(form.get("current")??""):password});
      const session=result.data.session;
      if(result.error || !session?.user.email_confirmed_at || session.user.email?.toLowerCase()!==email){
        await recordAuthEvent(db,{email,ip,outcome:"login_failed"});
        return failed;
      }
      if(mode==="change" || mode==="reset"){
        if(mode==="change" && session.user.id!==viewer?.userId) return failed;
        const {error}=await auth.updateUser({password});
        if(error) return "Password could not be updated. Check your password and request a new code if needed.";
        await db.asSystem(async tx=>{
          await tx.query("delete from private.web_sessions where user_id=$1",[session.user.id]);
          await tx.query("insert into private.activity(actor,event) values($1,'password_changed')",[session.user.id]);
          await enqueue(tx,"password",email,"Your password has been updated. If you did not make this change, reset your password immediately.");
        });
        after(async()=>{await deliver(db,2).catch(()=>{});});
        await endSession();
        await auth.signOut({scope:"global"});
        next="/login?changed=1";
      }else await completeLogin(session,form.has("remember"));
    }
  } catch {return failed;}
  redirect(next);
}

export async function googleLogin(): Promise<{url:string} | {error:string}> {
  const unavailable = {error:"Google sign-in is unavailable. Try again or use your email."};
  if (process.env.SKOOLIX_GOOGLE_ENABLED !== "1") return unavailable;
  try {
    if (!await hitRateLimit(await getDb(),"oauth:"+(await clientIp()??"unknown"),20,900))
      return {error:limited};
    const {data,error}=await (await authClient(true)).signInWithOAuth({
      provider:"google",
      options:{
        skipBrowserRedirect:true,
        redirectTo:siteOrigin()+"/auth/callback",
        queryParams:{prompt:"select_account"},
      },
    });
    if (error || !data.url) return unavailable;
    const url=new URL(data.url);
    if (url.origin!==new URL(process.env.SUPABASE_URL!).origin || url.pathname!=="/auth/v1/authorize") return unavailable;
    return {url:url.href};
  } catch {return unavailable;}
}
