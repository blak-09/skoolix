import { NextResponse } from "next/server";
import { authClient, completeLogin, siteOrigin } from "@/server/auth/production";

export async function GET(request:Request) {
  const url=new URL(request.url);
  const code=url.searchParams.get("code");
  let path=url.searchParams.get("error")==="access_denied" ? "/login?error=cancelled" : "/login?error=google";
  if(!url.searchParams.has("error") && code && code.length<2048 && process.env.SKOOLIX_GOOGLE_ENABLED==="1"){
    try {
      const {data,error}=await (await authClient(true)).exchangeCodeForSession(code);
      if(error || !data.session) path="/login?error=expired";
      else if(data.session.user.identities?.some(i=>i.provider==="google")){
        await completeLogin(data.session,false);
        path="/live";
      }
    } catch { /* Discard provider errors and codes. */ }
  }
  const origin = siteOrigin();
  return NextResponse.redirect(origin+path,{status:303,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
