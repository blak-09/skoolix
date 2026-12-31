"use server";

import {requestReset,takeReset} from "@/server/pilot";
import {createClient} from "@supabase/supabase-js";
import {assertTarget} from "@/server/db/target";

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
const unavailable="Sign-in service unavailable. Please try again shortly.";
const credentials="Check your email and password. If you used Google, choose Continue with Google. Confirm your email if requested.";
const limited="Too many attempts. Please try again later.";

// Only fixed categories are logged. Provider messages can include personal details.
function authFailure(error:{code?:string;status?:number}, signup:boolean){
  switch(error.code){
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":return limited;
    case "weak_password":return "Choose a stronger password that you have not used before.";
    case "signup_disabled":
    case "email_provider_disabled":return "Email registration is unavailable. Try Google sign-in.";
    case "email_address_invalid":return "Check the email address and try again.";
  }
  if(error.status===429)return limited;
  if((error.status??0)>=500||error.status===0){
    console.warn(signup?"skoolix_auth:signup_provider":"skoolix_auth:login_provider");
    return signup?"Registration service unavailable. Try Google sign-in or try again later.":unavailable;
  }
  return signup?"Check your details. If you already have an account, sign in instead.":credentials;
}

export async function authenticate(mode:Mode, _state:string, form:FormData): Promise<string> {
  if(!modes.includes(mode)) return failed;
  let next="/live";
  let stage="validation";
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
    stage="rate_limit";
    const db=await getDb();
    const ip=await clientIp();
    if(!await hitRateLimit(db,"account:ip:"+(ip??"unknown"),40,900) ||
       !await hitRateLimit(db,"account:"+mode+":"+emailHash(email),mode==="forgot"||mode==="register"?3:8,900)) return limited;
    if(mode==="login" && await isLocked(db,email)) return limited;
    stage="provider";

    if(mode==="forgot"){
      await db.asSystem(tx=>requestReset(tx,email));
      next="/login?mode=forgot&sent=1";
    } else if(mode==="reset"){
      assertTarget(process.env);
      const userId=await db.asSystem(tx=>takeReset(tx,email,token));
      const admin=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{
        auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
      });
      const {error}=await admin.auth.admin.updateUserById(userId,{password});
      if(error)return "Request a new reset token from your administrator.";
      await db.asSystem(tx=>tx.query("delete from private.web_sessions where user_id=$1",[userId]));
      await endSession();
      next="/login?changed=1";
    } else if(details?.success){
      if(process.env.SKOOLIX_PASSWORD_SIGNUP!=="1")return "Registration is awaiting administrator setup. Existing accounts can sign in.";
      const profile=details.data;
      const auth=await authClient();
      const {data,error}=await auth.signUp({email,password,options:{data:profile}});
      const session=data.session;
      if(error) return authFailure(error,true);
      if(!session) return "If email verification is required, check your inbox. If you already have an account, sign in.";
      if(!session.user.email_confirmed_at || session.user.email?.toLowerCase()!==email) return failed;
      stage="signup_session";
      await completeLogin(session,false);
      next="/live/join?role="+profile.interest;
    }else {
      const auth=await authClient();
      const result=await auth.signInWithPassword({email,password:mode==="change"?String(form.get("current")??""):password});
      const session=result.data.session;
      if(result.error || !session?.user.email_confirmed_at || session.user.email?.toLowerCase()!==email){
        if(result.error && (result.error.status===429 || (result.error.status??0)>=500 || result.error.status===0))
          return authFailure(result.error,false);
        await recordAuthEvent(db,{email,ip,outcome:"login_failed"});
        return result.error?authFailure(result.error,false):failed;
      }
      if(mode==="change"){
        if(mode==="change" && session.user.id!==viewer?.userId) return failed;
        const {error}=await auth.updateUser({password});
        if(error) return "Password could not be updated. Check your password and contact your administrator if needed.";
        await db.asSystem(async tx=>{
          await tx.query("delete from private.web_sessions where user_id=$1",[session.user.id]);
          await tx.query("insert into private.activity(actor,event) values($1,'password_changed')",[session.user.id]);
          await enqueue(tx,"password",email,"Your password has been updated. If you did not make this change, reset your password immediately.");
        });
        after(async()=>{await deliver(db,2).catch(()=>{});});
        await endSession();
        await auth.signOut({scope:"global"});
        next="/login?changed=1";
      }else {stage="login_session"; await completeLogin(session,form.has("remember"));}
    }
  } catch {
    console.warn("skoolix_auth:"+stage);
    return stage.endsWith("_session")?"We could not start your session. Try signing in again.":unavailable;
  }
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
