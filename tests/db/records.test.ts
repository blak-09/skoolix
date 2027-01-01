import { beforeAll, afterAll, it, expect } from "vitest";
import { saveAttendance, saveRecord, latestRecords, attendanceSummary } from "@/server/data/class-records";
import type { Db } from "@/server/db/types";
import { as, freshDb, ID } from "../helpers/db";
import { checkLoginDatabase, loginAvailable } from "@/server/db/readiness";

let db: Db;
beforeAll(async () => { db = await freshDb(); });
afterAll(() => db.close());
it("verifies schema through the anonymous role and handles connection errors", async () => {
  expect(await loginAvailable(async () => { throw new Error("offline"); })).toBe(false);
  expect(await checkLoginDatabase(db)).toBe(true);
});
const day = new Date(Date.now()+19800000).toISOString().slice(0,10);
const base = { group:ID.group8B, student:ID.aarav, day, kind:"attendance", status:"absent", note:"" };
const save = (user: string, values = {}) => as(db,user,tx => saveRecord(tx,ID.orgA,{...base,...values}));
it("attendance corrections replace one row and update attendance reports", async () => {
  await save(ID.meenaA);
  await save(ID.meenaA,{status:"present"});
  const report = await as(db,ID.adminA,tx=>attendanceSummary(tx,ID.orgA,null,null));
  expect(report).toMatchObject([{present:1,absent:0}]);
});
it("only assigned teachers can write for a currently enrolled child", async () => {
  for (const user of [ID.ashaA,ID.adminA,ID.raviA,ID.teacherB])
    await expect(save(user)).rejects.toThrow();
  await expect(save(ID.meenaA,{student:ID.kabir})).rejects.toThrow();
  await expect(save(ID.meenaA,{student:ID.rohanB})).rejects.toThrow();
});
it("approved parents see only their own updates and no other class", async () => {
  for (const kind of ["remark","meeting","sports"])
    await save(ID.meenaA,{kind,status:"posted",note:"Practice"});
  await save(ID.meenaA,{student:ID.diya,kind:"remark",status:"posted",note:"Other"});
  for (const user of [ID.vikramA, ID.raviA, ID.parentB, ID.adminB])
    expect(await as(db,user,tx=>latestRecords(tx,ID.orgA,null,null))).toEqual([]);
  const records = await as(db,ID.ashaA,tx=>latestRecords(tx,ID.orgA,null,null));
  expect(records.filter(r=>r.note==="Practice")).toHaveLength(3);
  expect(records.every(r=>r.student===ID.aarav)).toBe(true);
});
it("only the assigned teacher can retrieve a test answer key", async () => {
  const key = (user: string) => as(db,user,tx=>tx.query(
    "select public.teacher_key('test',$1) as rubric", ["a0000000-0000-4000-8000-000000000301"]));
  await expect(as(db,ID.ashaA,tx=>tx.query("select answer_key from public.tests"))).rejects.toThrow(/permission denied/);
  for (const user of [ID.ashaA,ID.adminA,ID.raviA,ID.teacherB])
    expect((await key(user))[0].rubric).toBeNull();
  expect((await key(ID.meenaA))[0].rubric).toBeTruthy();
});
it("requires an assigned teacher even for admin and rejects forged maxima", async () => {
  const copy = "a0000000-0000-4000-8000-000000000401";
  const hw = "a0000000-0000-4000-8000-000000000202";
  const approve = (user: string, marks: unknown) => as(db,user,tx=>tx.query("select public.approve_test_copies($1,$2,null)",[[copy],marks]));
  await expect(approve(ID.adminA,null)).rejects.toThrow(/not_allowed/);
  await expect(as(db,ID.adminA,tx=>tx.query("select public.review_homework($1,null,null)",[hw]))).rejects.toThrow(/not_allowed/);
  for (const marks of [[{no:"1",marks:1,max:2}], [{no:"1",marks:50,max:50},{no:"2",marks:0,max:2}],
    [{no:"1",marks:1,max:2},{no:"1",marks:1,max:2}]])
    await expect(approve(ID.meenaA,JSON.stringify(marks))).rejects.toThrow(/invalid_marks/);
});

it("restricts a meeting to its approved parent and current class teacher",async()=>{
  const submit=(user:string,teacher:string=ID.meenaA,child:string=ID.aarav)=>as(db,user,tx=>tx.query(
    "insert into public.meeting_requests(org_id,group_id,student_id,teacher_id,requested_day,note) values($1,$2,$3,$4,$5,'Progress') returning id",
    [ID.orgA,ID.group8B,child,teacher,day]));
  for(const user of [ID.adminA,ID.raviA,ID.teacherB,ID.meenaA]) await expect(submit(user)).rejects.toThrow();
  await expect(submit(ID.ashaA,ID.raviA)).rejects.toThrow();
  await expect(submit(ID.ashaA,ID.meenaA,ID.kabir)).rejects.toThrow();
  await expect(submit(ID.ashaA)).resolves.toHaveLength(1);
  await expect(submit(ID.ashaA)).rejects.toThrow();
  const read=(user:string)=>as(db,user,tx=>tx.query("select decision from public.meeting_requests"));
  const decide=(user:string)=>as(db,user,tx=>tx.query("update public.meeting_requests set decision='accepted' returning id"));
  for(const user of [ID.adminA,ID.raviA,ID.teacherB])expect(await read(user)).toHaveLength(0);
  for(const user of [ID.ashaA,ID.raviA,ID.teacherB])expect(await decide(user)).toHaveLength(0);
  expect(await decide(ID.meenaA)).toHaveLength(1);
  expect(await decide(ID.meenaA)).toHaveLength(0);
  expect(await read(ID.ashaA)).toEqual([{decision:"accepted"}]);
});

it("saves a register atomically and rejects stale edits, future dates and other classes",async()=>{
  const when="2025-03-11";
  const submit=(changes:unknown[],date=when)=>as(db,ID.meenaA,tx=>saveAttendance(tx,ID.orgA,{group:ID.group8B,day:date,changes}));
  const first={student:ID.aarav,status:"late",previous:null};
  const second={student:ID.diya,status:"present",previous:null};
  await expect(submit([first],"2099-01-01")).rejects.toThrow();
  await expect(submit([first,{...second,student:ID.rohanB}])).rejects.toThrow();
  await submit([first,second]);
  const correction={...first,previous:"late",status:"present"};
  await submit([correction]);
  await expect(submit([correction,{...second,previous:"present",status:"absent"}])).rejects.toThrow("stale_register");
  const rows=await as(db,ID.meenaA,tx=>tx.query("select status from public.class_records where day=$1 and group_id=$2",[when,ID.group8B]));
  expect(rows).toEqual([{status:"present"},{status:"present"}]);
});
