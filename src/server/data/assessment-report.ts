import "server-only";
import type {Tx} from "@/server/db/types";

export type AssessmentRow = {
  kind:"Homework"|"Exam"; title:string; className:string; subject:string;
  student:string; studentId:string; day:string; status:string; total:number|null; maximum:number;
};

// Use the current roster, one latest attempt per learner and no AI-only scores.
// Explicit staff scope also excludes classes visible through a second parent role.
export function assessmentReport(tx:Tx,org:string,role:"admin"|"teacher"){
  return tx.query<AssessmentRow>(`
    with roster as (
      select e.student_id, e.group_id, g.name as class_name, s.full_name
      from public.enrollments e join public.groups g on g.id=e.group_id and g.org_id=e.org_id
      join public.academic_years y on y.id=e.academic_year_id and y.is_current
      join public.students s on s.id=e.student_id and s.org_id=e.org_id and s.status='active'
      where e.org_id=$1 and e.academic_year_id=g.academic_year_id
        and (($2='admin' and public.is_org_admin(e.org_id)) or
             ($2='teacher' and e.group_id in (select public.my_teacher_group_ids())))
    )
    select 'Homework' as kind, a.title, r.class_name as "className", s.name as subject,
      r.full_name as student, r.student_id as "studentId", (a.due_at at time zone 'Asia/Kolkata')::date::text as day,
      case when h.status='excused' then 'Excused'
           when h.id is null or h.status in ('not_submitted','late') then
             case when a.due_at < now() then 'Missing' else 'Pending' end
           when h.status='checked' and h.checked_by_kind='teacher' then 'Published'
           when h.status in ('checking','submitted') then 'Processing' else 'Needs review' end as status,
      case when h.status='checked' and h.checked_by_kind='teacher' then h.total::float8 end as total,
      a.max_marks::float8 as maximum
    from roster r join public.homework_assignments a on a.group_id=r.group_id and a.org_id=$1
    join public.subjects s on s.id=a.subject_id
    left join lateral (select x.id,x.status,x.total,x.checked_by_kind from public.homework_submissions x
      where x.assignment_id=a.id and x.student_id=r.student_id order by x.attempt_no desc limit 1) h on true
    where a.due_at >= now()-interval '90 days'
    union all
    select 'Exam', t.title, r.class_name,s.name,r.full_name,r.student_id,t.held_on::text,
       case when c.id is null then 'Pending' when c.status='published' and t.published_at is not null then 'Published'
         when c.status='approved' then 'Approved' when c.status in ('checking','uploaded') then 'Processing' else 'Needs review' end,
       case when c.status='published' and t.published_at is not null then c.total::float8 end,t.max_marks::float8
    from roster r join public.tests t on t.group_id=r.group_id and t.org_id=$1
    join public.subjects s on s.id=t.subject_id
    left join public.test_copies c on c.test_id=t.id and c.student_id=r.student_id
    where t.held_on >= (now() at time zone 'Asia/Kolkata')::date-90
    order by day desc, title, student limit 5001`,[org,role]);
}
