import "server-only";
import { createClient, type Session } from "@supabase/supabase-js";
import { decodeJwt } from "jose";
import { signupDetails } from "@/lib/account-validation";
import { z } from "zod";
import { cookies } from "next/headers";
import { getDb } from "@/server/db";
import { assertTarget } from "@/server/db/target";
import { clientIp, startSession } from "@/server/session";
import { after } from "next/server";
import { deliver, enqueue } from "@/server/mail";
import { recordAuthEvent } from "./rate-limit";

export function siteOrigin() {
  const url = new URL(process.env.SKOOLIX_ORIGIN || "http://localhost:3000");
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost","127.0.0.1"].includes(url.hostname) && !process.env.VERCEL))
    throw new Error("Invalid site origin");
  return url.origin;
}

export async function authClient(oauth=false) {
  assertTarget(process.env);
  const jar=await cookies();
  const name=(k:string)=>"skx_"+k;
  const memory=new Map<string,string>();
  return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_ANON_KEY!,{
    auth:{flowType:oauth?"pkce":"implicit",autoRefreshToken:false,detectSessionInUrl:false,persistSession:true,
      storage:{
        getItem(k){return k.endsWith("-code-verifier") ? jar.get(name(k))?.value ?? null : memory.get(k) ?? null;},
        setItem(k,v){
          if(k.endsWith("-code-verifier")) jar.set(name(k),v,{maxAge:600,httpOnly:true,sameSite:"lax",secure:siteOrigin().startsWith("https:"),path:"/"});
          else memory.set(k,v);
        },
        removeItem(k){if(k.endsWith("-code-verifier")) jar.delete(name(k)); else memory.delete(k);},
      }},
  }).auth;
}

export async function completeLogin(session:Session|null, remember:boolean) {
  const user=session?.user;
  if(!session || !user?.email || !user.email_confirmed_at) throw new Error("Not verified");
  // Only accept sessions from a successful server-to-provider exchange.
  const sid=z.uuid().parse(decodeJwt(session.access_token).session_id);
  const db=await getDb();
  const ip=await clientIp();
  const [active]=await db.asSystem(tx=>tx.query(
    `select 1 from auth.sessions s join auth.users u on u.id=s.user_id left join private.account_settings a on a.user_id=u.id
     where s.id=$1 and s.user_id=$2 and u.email_confirmed_at is not null and not coalesce(a.disabled,false)
     and (u.banned_until is null or u.banned_until<now())`,[sid,user.id]));
  if(!active) throw new Error("Account unavailable");
  await db.asUser({userId:user.id,ip}, async tx=>{
    await tx.query("select public.ensure_my_profile()");
    await tx.query("select public.claim_invitations()");
  });
  await db.asSystem(async tx=>{
    const created=await tx.query("insert into private.account_settings(user_id) values ($1) on conflict do nothing returning user_id",[user.id]);
    // Self-reported details are only onboarding hints. Access comes from active memberships.
    const details=signupDetails.safeParse(user.user_metadata);
    if(created.length && details.success){
      const profile=details.data;
      await tx.query("update public.profiles set full_name=coalesce(full_name,$2),phone=coalesce(phone,$3) where id=$1",
        [user.id,profile.full_name,profile.contact_phone||null]);
      await tx.query("insert into private.activity(actor,event) values($1,$2)",[user.id,"interest_"+profile.interest]);
    }
    if(created.length) await enqueue(tx,"welcome",user.email!,"Your account is verified. Sign in to complete your profile and join your school.");
    await tx.query("update public.profiles set email=$2 where id=$1 and email is distinct from $2",[user.id,user.email!.toLowerCase()]);
  });
  await recordAuthEvent(db,{email:user.email,userId:user.id,outcome:"login_ok",ip});
  await startSession(user.id,remember,sid);
  after(async()=>{await deliver(db,2).catch(()=>{});});
}
