"use server";
import {getViewer} from "@/server/viewer";
import {getDb} from "@/server/db";
import {platform} from "@/server/platform";
import {issuePass,issueReset} from "@/server/pilot";
import {hitRateLimit} from "@/server/auth/rate-limit";
export async function issueCode(_:string,form:FormData){
  try{
    const actor=await getViewer();
    if(!actor||!form.has("verified")||!await hitRateLimit(await getDb(),"issue:"+actor.userId,30,600))return "failed";
    const value=(k:string)=>String(form.get(k)||"");
    if(value("kind")==="reset")return await platform((tx,user)=>issueReset(tx,user,value("id")));
    return await (await getDb()).asSystem(tx=>issuePass(tx,actor.userId,value("id"),value("group")||null,value("subject")||null));
  }catch{return "failed";}
}
