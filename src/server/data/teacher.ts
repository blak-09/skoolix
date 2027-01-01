import type { Tx } from "@/server/db/types";

export type TeacherGroup = {
  group_id: string;
  group_name: string;
  is_class_teacher: boolean;
  subjects: string | null;
  students: number;
};

/** The groups I teach (RLS already limits rows to my own groups). */
export async function myGroups(tx: Tx, userId: string, orgId: string): Promise<TeacherGroup[]> {
  return tx.query<TeacherGroup>(
    `select g.id as group_id, g.name as group_name,
            (g.class_teacher_id = $1) as is_class_teacher,
            (select string_agg(s.name, ', ' order by s.name) from public.teacher_assignments ta
               join public.subjects s on s.id = ta.subject_id
             where ta.group_id = g.id and ta.teacher_id = $1) as subjects,
            (select count(*)::int from public.enrollments e join public.students s on s.id=e.student_id and s.status='active' where e.group_id = g.id) as students
     from public.groups g join public.academic_years y on y.id=g.academic_year_id and y.is_current
     where g.org_id = $2
       and (g.class_teacher_id = $1 or exists (select 1 from public.teacher_assignments ta where ta.group_id = g.id and ta.teacher_id = $1))
     order by (g.class_teacher_id = $1) desc, g.class_level nulls last, g.name`,
    [userId, orgId],
  );
}

export async function groupRoster(tx: Tx, groupId: string) {
  return tx.query<{ id: string; full_name: string; admission_no: string; roll_no: string | null; parents: number }>(
    `select s.id, s.full_name, s.admission_no, s.roll_no,
            (select count(*)::int from public.parent_links pl where pl.student_id = s.id and pl.status = 'approved') as parents
     from public.enrollments e join public.students s on s.id = e.student_id
     where e.group_id = $1 and s.status = 'active'
     order by s.roll_no nulls last, s.full_name`,
    [groupId],
  );
}
