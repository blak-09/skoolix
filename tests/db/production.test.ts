import { afterAll, beforeAll, expect, it } from "vitest";
import { freshDb, as, ID } from "../helpers/db";
import { findLeads, insertLead, updateLead } from "@/server/leads";
import { strongPassword } from "@/lib/account-validation";
import type { Db } from "@/server/db";

let db:Db;
beforeAll(async()=>{db=await freshDb();});
afterAll(async()=>db.close());
const data={name:"Sample Owner",email:"lead@example.invalid",phone:"9876543210",role:"owner",
  org:"Sample School",orgType:"school",city:"Mumbai",students:"lt200",language:"en",consent:true};

it("requires a valid work email, consent and a strong password",async()=>{
  expect(strongPassword.safeParse("short").success).toBe(false);
  expect(strongPassword.safeParse("A very long example 2").success).toBe(true);
  for(const patch of [{email:""},{consent:false},{role:"superadmin"}])
    await expect(db.asSystem(tx=>insertLead(tx,"demo",{...data,...patch}))).rejects.toThrow();
  expect(await db.asSystem(tx=>findLeads(tx,"","",0))).toHaveLength(0);
});

it("rolls back the request and both email jobs on a failed transaction",async()=>{
  await expect(db.asSystem(async tx=>{
    await insertLead(tx,"demo",data);
    throw new Error("rollback");
  })).rejects.toThrow("rollback");
  expect(await db.asSystem(tx=>tx.query("select id from private.delivery"))).toHaveLength(0);
});

it("stores a request with two pending notifications and idempotent scheduling",async()=>{
  const id=await db.asSystem(tx=>insertLead(tx,"quote",data));
  const rows=await db.asSystem(tx=>findLeads(tx,"owner","new",0));
  expect(rows).toHaveLength(1);
  expect(rows[0].id).toEqual(id);
  const form=new FormData();
  form.set("id",id);form.set("status","scheduled");form.set("notes","Sample notes");form.set("slot","2099-02-05T13:00");
  for(let i=0;i<2;i++) await db.asSystem(tx=>updateLead(tx,ID.adminA,form));
  const deliveries=await db.asSystem(tx=>tx.query("select template from private.delivery where lead_id=$1 and sent_at is null",[id]));
  expect(deliveries).toHaveLength(3);
  expect(await db.asSystem(tx=>findLeads(tx,"","scheduled",0))).toHaveLength(1);
});

it("keeps sessions, private leads and mail out of school and anonymous roles",async()=>{
  for(const userId of [null,ID.adminA,ID.meenaA,ID.ashaA])
    for(const table of ["web_sessions","leads","delivery","activity","account_settings"])
      await expect(db.asUser({userId},tx=>tx.query("select 1 from private."+table))).rejects.toThrow();
});

it("never grants invitations to unverified identities",async()=>{
  const [user]=await db.asSystem(tx=>tx.query<{id:string}>("insert into auth.users(email,email_confirmed_at) values('unverified@example.invalid',null) returning id"));
  await db.asSystem(tx=>tx.query("insert into public.invitations(org_id,email,role,invited_by) values($1,'unverified@example.invalid','teacher',$2)",[ID.orgA,ID.adminA]));
  expect(await as(db,user.id,tx=>tx.query("select public.claim_invitations() as n"))).toEqual([{n:0}]);
});

it("pauses both public intake forms without losing existing leads",async()=>{
  const before=await db.asSystem(tx=>findLeads(tx,"","",0));
  await db.asSystem(tx=>tx.query("update private.platform_settings set accept_requests=false"));
  try {
    for(const kind of ["demo","quote"])
      await expect(db.asSystem(tx=>insertLead(tx,kind,data))).rejects.toThrow("intake_closed");
    expect(await db.asSystem(tx=>findLeads(tx,"","",0))).toEqual(before);
  } finally {
    await db.asSystem(tx=>tx.query("update private.platform_settings set accept_requests=true"));
  }
});
