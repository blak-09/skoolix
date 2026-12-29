"use server";

import { after } from "next/server";
import { schema } from "@/lib/leads";
import { clientIp } from "@/server/session";
import { emailHash, hitRateLimit } from "@/server/auth/rate-limit";
import { getDb } from "@/server/db";
import { deliver } from "@/server/mail";
import { insertLead } from "@/server/leads";

export async function submitLead(kind: "demo"|"quote"|"school", input: unknown) {
  const parsed=schema.safeParse(input);
  if(!parsed.success || (kind==="school" && (!parsed.data.state || !["admin","director","principal","owner","coaching_owner"].includes(parsed.data.role))) || (kind==="demo" && (!parsed.data.state || !parsed.data.features?.length || !parsed.data.mode))) return {error:"Please check the required fields."};
  if(parsed.data.preferred && parsed.data.preferred<new Date().toISOString().slice(0,10)) return {error:"Choose today or a future date."};
  try {
    const db=await getDb();
    if(!await hitRateLimit(db,"leads:"+emailHash(await clientIp()??"unknown"),10,3600) ||
       !await hitRateLimit(db,"lead-email:"+emailHash(parsed.data.email),3,86400))
      return {error:"Too many requests. Please try again later."};
    const id=await db.asSystem(tx=>insertLead(tx,kind,parsed.data));
    after(async()=>{await deliver(db,2).catch(()=>{});});
    return {id};
  }catch (error) {
    if(error instanceof Error && error.message==="duplicate") return {error:"A recent request is already on file. Please allow ten minutes before submitting another."};
    if(error instanceof Error && error.message==="intake_closed") return {error:"Requests are paused. Please try again later."};
    return {error:"We could not save your request. Please try again later."};}
}
