import {afterAll,beforeAll,expect,it} from "vitest";
import {as,ID,newUser,freshDb} from "../helpers/db";
import {registerSchool,requestTeaching,decideTeacher} from "@/server/school-access";
import type {Db} from "@/server/db/types";

let db:Db;
beforeAll(async()=>{db=await freshDb()});
afterAll(async()=>{await db.close()});

it("only grants admin rights inside the newly created empty school",async()=>{
  const user=await newUser(db,"owner@school.invalid");
  const school=await db.asSystem(tx=>registerSchool(tx,user,{name:"Synthetic Centre",type:"coaching",org_id:ID.orgA}));
  expect(school.join_code).toMatch(/^[A-Z0-9]{6}$/);
  expect(school.id).not.toEqual(ID.orgA);
  const [r]=await as(db,user,tx=>tx.query("select public.is_org_admin($1) own,public.is_org_admin($2) other,public.is_platform_admin() platform,(select count(*)::int from public.students) students",[school.id,ID.orgA]));
  expect(r).toEqual({own:true,other:false,platform:false,students:0});
  await expect(db.asSystem(tx=>registerSchool(tx,user,{name:"Synthetic Centre",type:"coaching"}))).rejects.toThrow();
});

it("requires approval by the correct admin and a valid local class before teacher access",async()=>{
  const user=await newUser(db,"request@school.invalid");
  await db.asSystem(tx=>requestTeaching(tx,user,"sunrse"));
  await expect(db.asSystem(tx=>requestTeaching(tx,user,"SUNRSE"))).rejects.toThrow();
  const list=(id:string)=>as(db,id,tx=>tx.query<{id:string}>("select id from public.teacher_requests_for_admin($1)",[ID.orgA]));
  expect(await list(ID.adminB)).toEqual([]);
  expect(await list(user)).toEqual([]);
  const [pending]=await list(ID.adminA);
  const form=new FormData();
  for(const [k,v] of Object.entries({request:pending.id,group:ID.group8B,subject:ID.mathsA,verified:"on",decision:"approved"}))form.set(k,v);
  const add=(actor:string)=>db.asSystem(tx=>decideTeacher(tx,actor,ID.orgA,form));
  await expect(add(ID.adminB)).rejects.toThrow();
  await expect(add(user)).rejects.toThrow();
  form.set("group",ID.groupB);
  await expect(add(ID.adminA)).rejects.toThrow();
  expect(await as(db,user,tx=>tx.query("select * from public.memberships where user_id=$1",[user]))).toEqual([]);
  form.set("group",ID.group8B);
  await add(ID.adminA);
  await expect(add(ID.adminA)).rejects.toThrow();
  expect(await as(db,user,tx=>tx.query("select role from public.memberships where user_id=$1",[user]))).toEqual([{role:"teacher"}]);
});

it("rejects a class teacher deciding a parent link",async()=>{
  const [link]=await db.asSystem(tx=>tx.query<{id:string}>("select id from public.parent_links where parent_id=$1",[ID.vikramA]));
  await expect(as(db,ID.meenaA,tx=>tx.query("select public.decide_parent_link($1,'approved',null)",[link.id]))).rejects.toThrow(/not_allowed/);
});
