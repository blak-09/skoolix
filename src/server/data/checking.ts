import "server-only";
import type { CheckResult } from "@/lib/ai/schema";
import type { Tx } from "@/server/db/types";

/**
 * Reads for the real (signed-in) homework and test screens. Every query runs as the
 * signed-in user, so Row Level Security decides what comes back: a parent's queries only
 * ever see their own approved child, a teacher's only the groups they teach.
 */

export type KeyLine = { chapter?: string; topic?: string; difficulty?: string; duration?:number; examType?:string; no: string; question?: string; rubric?: string; answer: string; marks: number };
export type MarkLine = { no: string; marks: number; max: number };

export interface TeachOption {
  groupId: string;
  groupName: string;
  subjectId: string;
  subjectName: string;
}

/** Group + subject pairs this teacher may post to (admins: every group and subject). */
export async function teachOptions(tx: Tx, orgId: string): Promise<TeachOption[]> {
  return tx.query<TeachOption>(
    `select g.id as "groupId", g.name as "groupName", s.id as "subjectId", s.name as "subjectName"
     from public.teacher_assignments ta
     join public.groups g on g.id = ta.group_id
     join public.subjects s on s.id = ta.subject_id
     where ta.org_id = $1 and ta.teacher_id = auth.uid()
     union
     select g.id, g.name, s.id, s.name from public.groups g cross join public.subjects s
     where g.org_id = $1 and s.org_id = $1 and public.is_org_admin($1)
     order by 2, 4`,
    [orgId],
  );
}

export interface HomeworkRow {
  id: string;
  title: string;
  groupName: string;
  subjectName: string;
  dueAt: string;
  checkMode: "ai_auto" | "teacher_only";
  students: number;
  handedIn: number;
  checked: number;
  ready: number;
  look: number;
  checking: number;
}

export async function teacherHomework(tx: Tx, orgId: string): Promise<HomeworkRow[]> {
  return tx.query<HomeworkRow>(
    `select a.id, a.title, g.name as "groupName", s.name as "subjectName", a.due_at as "dueAt", a.check_mode as "checkMode",
            (select count(*)::int from public.enrollments e where e.group_id = a.group_id) as students,
            (count(l.id) filter (where l.status <> 'excused'))::int as "handedIn",
            (count(l.id) filter (where l.status = 'checked'))::int as checked,
            (count(l.id) filter (where l.status = 'needs_teacher' and l.flags = array['auto_off']))::int as ready,
            (count(l.id) filter (where l.status = 'needs_teacher' and l.flags <> array['auto_off']))::int as look,
            (count(l.id) filter (where l.status in ('submitted', 'checking')))::int as checking
     from public.homework_assignments a
     join public.groups g on g.id = a.group_id
     join public.subjects s on s.id = a.subject_id
     left join lateral (
       select distinct on (x.student_id) x.id, x.status, x.flags from public.homework_submissions x
       where x.assignment_id = a.id order by x.student_id, x.attempt_no desc
     ) l on true
     where a.org_id = $1 and a.group_id in (select public.my_teacher_group_ids())
     group by a.id, g.name, s.name
     order by a.due_at desc limit 50`,
    [orgId],
  );
}

export interface TestRow {
  id: string;
  title: string;
  groupName: string;
  subjectName: string;
  heldOn: string;
  publishedAt: string | null;
  students: number;
  copies: number;
  suggested: number;
  look: number;
  approved: number;
  checking: number;
}

export async function teacherTests(tx: Tx, orgId: string): Promise<TestRow[]> {
  return tx.query<TestRow>(
    `select t.id, t.title, g.name as "groupName", s.name as "subjectName", t.held_on::text as "heldOn", t.published_at as "publishedAt",
            (select count(*)::int from public.enrollments e where e.group_id = t.group_id) as students,
            count(c.id)::int as copies,
            (count(c.id) filter (where c.status = 'suggested'))::int as suggested,
            (count(c.id) filter (where c.status = 'needs_teacher'))::int as look,
            (count(c.id) filter (where c.status in ('approved', 'published')))::int as approved,
            (count(c.id) filter (where c.status in ('uploaded', 'checking')))::int as checking
     from public.tests t
     join public.groups g on g.id = t.group_id
     join public.subjects s on s.id = t.subject_id
     left join public.test_copies c on c.test_id = t.id
     where t.org_id = $1 and t.group_id in (select public.my_teacher_group_ids())
     group by t.id, g.name, s.name
     order by t.held_on desc, t.created_at desc limit 50`,
    [orgId],
  );
}

export interface CopyView {
  /** The submission or test copy id; null when nothing is handed in yet. */
  id: string | null;
  studentId: string;
  studentName: string;
  rollNo: string | null;
  status: string;
  flags: string[];
  checkedByKind: "ai" | "teacher" | null;
  files: string[];
  ai: CheckResult | null;
  review: { marks: MarkLine[]; total: number; feedback: string; source: "ai" | "teacher" } | null;
}

export interface WorkDetail {
  id: string;
  title: string;
  groupName: string;
  subjectName: string;
  when: string;
  instructions?:string;
  key: KeyLine[];
  maxMarks: number;
  checkMode?: "ai_auto" | "teacher_only";
  publishedAt?: string | null;
  copies: CopyView[];
  matches: { file: string; student: string; page: number }[][];
}

// The scope is the current roster's latest copies for one work item. File hashes
// stay in the database. Repeated pages in a single submission are not a match.
async function matchingPages(tx: Tx, copies: CopyView[]): Promise<WorkDetail["matches"]> {
  const pages = new Map(copies.flatMap(copy => copy.files.map((file, i) =>
    [file, { file, student: copy.studentName, page: i + 1 }] as const)));
  if (pages.size < 2) return [];
  const groups = await tx.query<{ ids: string[] }>(
    `select array_agg(id::text order by page_no, id) as ids from public.copy_files
     where id = any($1::uuid[]) group by sha256
     having count(distinct coalesce(submission_id, test_copy_id)) > 1`, [[...pages.keys()]]);
  return groups.map(group => group.ids.map(id => pages.get(id)!));
}

/** One homework with every student of the group and their latest hand-in. */
export async function homeworkDetail(tx: Tx, id: string): Promise<WorkDetail | null> {
  const [a] = await tx.query<{ id: string; title: string; groupId: string; groupName: string; subjectName: string; dueAt: string; instructions:string; key: KeyLine[]; maxMarks: string; checkMode: "ai_auto" | "teacher_only" }>(
    `select a.id, a.title, a.instructions, a.group_id as "groupId", g.name as "groupName", s.name as "subjectName", a.due_at as "dueAt",
            public.teacher_key('homework',a.id) as key, a.max_marks as "maxMarks", a.check_mode as "checkMode"
     from public.homework_assignments a join public.groups g on g.id = a.group_id join public.subjects s on s.id = a.subject_id
     where a.id = $1 and a.group_id in (select public.my_teacher_group_ids())`,
    [id],
  );
  if (!a) return null;
  const copies = await tx.query<CopyView>(
    `select l.id, st.id as "studentId", st.full_name as "studentName", st.roll_no as "rollNo",
            coalesce(l.status, 'not_submitted') as status, coalesce(l.flags, '{}') as flags, l.checked_by_kind as "checkedByKind",
            coalesce((select array_agg(f.id::text order by f.page_no) from public.copy_files f where f.submission_id = l.id), '{}') as files,
            (select r.result from public.ai_results r where r.submission_id = l.id order by r.created_at desc limit 1) as ai,
            (select jsonb_build_object('marks', v.marks, 'total', v.total, 'feedback', v.feedback, 'source', v.source)
               from public.reviews v where v.submission_id = l.id order by v.created_at desc limit 1) as review
     from public.enrollments e
     join public.students st on st.id = e.student_id
     left join lateral (
       select x.* from public.homework_submissions x where x.assignment_id = $1 and x.student_id = st.id order by x.attempt_no desc limit 1
     ) l on true
     where e.group_id = $2
     order by nullif(regexp_replace(st.roll_no, '\\D', '', 'g'), '')::int nulls last, st.full_name`,
    [id, a.groupId],
  );
  return { id: a.id, title: a.title, groupName: a.groupName, subjectName: a.subjectName, when: a.dueAt, instructions:a.instructions, key: a.key, maxMarks: Number(a.maxMarks), checkMode: a.checkMode, copies: copies.map(fixNumbers), matches: await matchingPages(tx, copies) };
}

export async function testDetail(tx: Tx, id: string): Promise<WorkDetail | null> {
  const [t] = await tx.query<{ id: string; title: string; groupId: string; groupName: string; subjectName: string; heldOn: string; key: KeyLine[]; maxMarks: string; publishedAt: string | null }>(
    `select t.id, t.title, t.group_id as "groupId", g.name as "groupName", s.name as "subjectName", t.held_on::text as "heldOn",
            public.teacher_key('test',t.id) as key, t.max_marks as "maxMarks", t.published_at as "publishedAt"
     from public.tests t join public.groups g on g.id = t.group_id join public.subjects s on s.id = t.subject_id
     where t.id = $1 and t.group_id in (select public.my_teacher_group_ids())`,
    [id],
  );
  if (!t) return null;
  const copies = await tx.query<CopyView>(
    `select c.id, st.id as "studentId", st.full_name as "studentName", st.roll_no as "rollNo",
            coalesce(c.status, 'not_submitted') as status, coalesce(c.flags, '{}') as flags, null as "checkedByKind",
            coalesce((select array_agg(f.id::text order by f.page_no) from public.copy_files f where f.test_copy_id = c.id), '{}') as files,
            (select r.result from public.ai_results r where r.test_copy_id = c.id order by r.created_at desc limit 1) as ai,
            (select jsonb_build_object('marks', v.marks, 'total', v.total, 'feedback', v.feedback, 'source', v.source)
               from public.reviews v where v.test_copy_id = c.id order by v.created_at desc limit 1) as review
     from public.enrollments e
     join public.students st on st.id = e.student_id
     left join public.test_copies c on c.test_id = $1 and c.student_id = st.id
     where e.group_id = $2
     order by nullif(regexp_replace(st.roll_no, '\\D', '', 'g'), '')::int nulls last, st.full_name`,
    [id, t.groupId],
  );
  return { id: t.id, title: t.title, groupName: t.groupName, subjectName: t.subjectName, when: t.heldOn, key: t.key, maxMarks: Number(t.maxMarks), publishedAt: t.publishedAt, copies: copies.map(fixNumbers), matches: await matchingPages(tx, copies) };
}

export interface ChildView {
  studentId: string;
  name: string;
  groupName: string;
  toDo: { instructions?:string; id: string; title: string; subjectName: string; dueAt: string; status: string }[];
  homework: { id: string; title: string; subjectName: string; status: string; checkedByKind: "ai" | "teacher" | null; total: number | null; max: number; feedback: string | null; marks: MarkLine[] | null; files: string[] }[];
  tests: { id: string; title: string; subjectName: string; heldOn: string; total: number; max: number; feedback: string; marks: MarkLine[]; files: string[] }[];
}

/** What a parent sees: only their approved children (RLS), only released results. */
export async function parentChildren(tx: Tx, orgId: string): Promise<ChildView[]> {
  const kids = await tx.query<{ studentId: string; name: string; groupId: string; groupName: string }>(
    `select st.id as "studentId", st.full_name as name, g.id as "groupId", g.name as "groupName"
     from public.parent_links pl
     join public.students st on st.id = pl.student_id
     join public.enrollments e on e.student_id = st.id
     join public.groups g on g.id = e.group_id
     join public.academic_years y on y.id=e.academic_year_id and y.is_current
     where pl.parent_id = auth.uid() and pl.status = 'approved' and pl.org_id = $1
     order by st.full_name`,
    [orgId],
  );
  const out: ChildView[] = [];
  for (const k of kids) {
    const toDo = await tx.query<ChildView["toDo"][number]>(
      `select a.id, a.title, a.instructions, s.name as "subjectName", a.due_at as "dueAt", coalesce(l.status, 'not_submitted') as status
       from public.homework_assignments a join public.subjects s on s.id = a.subject_id
       left join lateral (select x.status from public.homework_submissions x where x.assignment_id = a.id and x.student_id = $1 order by x.attempt_no desc limit 1) l on true
       where a.group_id = $2 and a.due_at > now() - interval '14 days' and coalesce(l.status, 'not_submitted') in ('not_submitted', 'late')
       order by a.due_at`,
      [k.studentId, k.groupId],
    );
    const homework = await tx.query<ChildView["homework"][number]>(
      `select l.id, a.title, s.name as "subjectName", l.status, l.checked_by_kind as "checkedByKind", l.total, a.max_marks as max,
              v.feedback, v.marks,
              coalesce((select array_agg(f.id::text order by f.page_no) from public.copy_files f where f.submission_id = l.id), '{}') as files
       from public.homework_assignments a join public.subjects s on s.id = a.subject_id
       join lateral (select x.* from public.homework_submissions x where x.assignment_id = a.id and x.student_id = $1 order by x.attempt_no desc limit 1) l on true
       left join lateral (select r.feedback, r.marks from public.reviews r where r.submission_id = l.id
         and l.status='checked' and r.reviewed_by=l.checked_by order by r.created_at desc limit 1) v on true
       where a.group_id = $2 and l.status not in ('not_submitted', 'excused')
       order by l.submitted_at desc nulls last limit 20`,
      [k.studentId, k.groupId],
    );
    const tests = await tx.query<ChildView["tests"][number]>(
      `select c.id, t.title, s.name as "subjectName", t.held_on::text as "heldOn", r.total, t.max_marks as max, r.feedback, r.marks,
              coalesce((select array_agg(f.id::text order by f.page_no) from public.copy_files f where f.test_copy_id = c.id), '{}') as files
       from public.test_copies c join public.tests t on t.id = c.test_id join public.subjects s on s.id = t.subject_id
       join lateral (select v.* from public.reviews v where v.test_copy_id = c.id and v.reviewed_by=c.approved_by order by v.created_at desc limit 1) r on true
       where c.student_id = $1 and c.status = 'published'
       order by t.held_on desc limit 20`,
      [k.studentId],
    );
    out.push({
      studentId: k.studentId,
      name: k.name,
      groupName: k.groupName,
      toDo,
      homework: homework.map((h) => ({ ...h, total: h.total === null ? null : Number(h.total), max: Number(h.max) })),
      tests: tests.map((x) => ({ ...x, total: Number(x.total), max: Number(x.max) })),
    });
  }
  return out;
}

function fixNumbers(c: CopyView): CopyView {
  return c.review ? { ...c, review: { ...c.review, total: Number(c.review.total) } } : c;
}
