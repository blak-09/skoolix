import { z } from "zod";
import type { Tx } from "@/server/db/types";

export const attendance = ["present", "absent", "late", "leave"] as const;
export const activities = ["remark", "meeting", "sports"] as const;

// Submit only edits. A stale register must never overwrite another teacher's work.
export async function saveAttendance(tx:Tx,org:string,input:unknown){
  const {group,day,changes}=z.object({
    group:z.uuid(),day:z.iso.date(),
    changes:z.array(z.object({
      student:z.uuid(),status:z.enum(attendance),previous:z.enum(attendance).nullable(),
    })).min(1).max(500),
  }).parse(input);
  const rows=await tx.query(`
    with edits as (
      select * from jsonb_to_recordset($4::jsonb) as x(student uuid,status text,previous text)
    )
    insert into public.class_records as r(org_id,group_id,student_id,day,kind,status,note)
      select $1,$2,student,$3::date,'attendance',status,'' from edits
      where $3::date <= (now() at time zone 'Asia/Kolkata')::date
      order by student
    on conflict (org_id,student_id,day) where kind='attendance'
    do update set status=excluded.status
      where r.group_id=excluded.group_id and r.status=(select previous from edits where student=r.student_id)
    returning id`,[org,group,day,JSON.stringify(changes)]);
  if(rows.length!==changes.length)throw new Error("stale_register");
}
export const entry = z.object({
  group: z.uuid(), student: z.uuid(), day: z.iso.date(),
  kind: z.enum(["attendance", ...activities]),
  status: z.enum([...attendance, "posted"]),
  note: z.string().trim().max(500),
}).refine(x => x.kind === "attendance" ? x.status !== "posted" : x.status === "posted" && !!x.note);

export async function saveRecord(tx: Tx, org: string, input: unknown) {
  const x = entry.parse(input);
  const rows = await tx.query(
    `insert into public.class_records(org_id, group_id, student_id, day, kind, status, note)
     values($1,$2,$3,$4::date,$5,$6,$7)
     on conflict (org_id,student_id,day) where kind='attendance'
     do update set status=excluded.status, note=excluded.note
     where class_records.group_id=excluded.group_id returning id`,
    [org, x.group, x.student, x.day, x.kind, x.status, x.note],
  );
  if (!rows.length) throw new Error("not_allowed");
}

type RecordRow = {
  id: string; student: string; name: string; day: string; kind: z.infer<typeof entry>["kind"];
  status: z.infer<typeof entry>["status"]; note: string;
};

export function latestRecords(tx: Tx, org: string, group: string | null, student: string | null, kind: string | null = null) {
  return tx.query<RecordRow>(
    `select r.id,r.student_id as student,s.full_name as name,r.day::text,r.kind,r.status,r.note
     from public.class_records r join public.students s on s.id=r.student_id
     where r.org_id=$1 and ($2::uuid is null or r.group_id=$2) and ($3::uuid is null or r.student_id=$3)
       and ($4::text is null or r.kind=$4)
     order by r.updated_at desc, r.id limit 30`, [org,group,student,kind],
  );
}

export function attendanceSummary(tx: Tx, org: string, group: string | null, student: string | null) {
  return tx.query<{ name: string; present: number; absent: number; late: number; leave: number }>(
    `select g.name, count(*) filter(where r.status='present')::int as present,
        count(*) filter(where r.status='absent')::int as absent,
        count(*) filter(where r.status='late')::int as late, count(*) filter(where r.status='leave')::int as leave
     from public.class_records r join public.groups g on g.id=r.group_id
     where r.org_id=$1 and r.kind='attendance' and ($2::uuid is null or r.group_id=$2)
       and ($3::uuid is null or r.student_id=$3)
       and r.day >= date_trunc('month',now() at time zone 'Asia/Kolkata')::date
       and r.day <= (now() at time zone 'Asia/Kolkata')::date
     group by g.id,g.name order by g.name`, [org,group,student],
  );
}
