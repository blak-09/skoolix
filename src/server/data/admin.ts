import type { Tx } from "@/server/db/types";

export type SetupStatus = {
  profile: boolean;
  branding: boolean;
  year: boolean;
  groups: boolean;
  subjects: boolean;
  teachers: boolean;
  students: boolean;
  completed: boolean;
};

export async function dashboardCounts(tx: Tx, orgId: string) {
  const [row] = await tx.query<{
    students: number;
    groups: number;
    teachers: number;
    pending_links: number;
    approved_parents: number;
    pending_invites: number;
    checks_this_month: number;
    cost_paise: string;
  }>(
    `select
       (select count(*)::int from public.students where org_id = $1 and status = 'active') as students,
       (select count(*)::int from public.groups where org_id = $1) as groups,
       (select count(*)::int from public.memberships where org_id = $1 and role = 'teacher' and status = 'active') as teachers,
       (select count(*)::int from public.parent_links where org_id = $1 and status = 'pending') as pending_links,
       (select count(distinct parent_id)::int from public.parent_links where org_id = $1 and status = 'approved') as approved_parents,
       (select count(*)::int from public.invitations where org_id = $1 and status = 'pending') as pending_invites,
       count(*)::int as checks_this_month, coalesce(sum(cost_paise), 0)::text as cost_paise
     from public.ai_usage where org_id = $1 and created_at >= date_trunc('month', now())`,
    [orgId],
  );
  return row;
}

export async function setupStatus(tx: Tx, orgId: string): Promise<SetupStatus> {
  const [r] = await tx.query<SetupStatus>(
    `select true as profile,
       (o.logo is not null or o.primary_color <> '#15707A') as branding,
       exists (select 1 from public.academic_years y where y.org_id = o.id and y.is_current) as year,
       exists (select 1 from public.groups g where g.org_id = o.id) as groups,
       exists (select 1 from public.subjects s where s.org_id = o.id) as subjects,
       (exists (select 1 from public.memberships m where m.org_id = o.id and m.role = 'teacher')
        or exists (select 1 from public.invitations i where i.org_id = o.id and i.role = 'teacher')) as teachers,
       exists (select 1 from public.students s where s.org_id = o.id) as students,
       (o.setup_completed_at is not null) as completed
     from public.organizations o where o.id = $1`,
    [orgId],
  );
  return r;
}

export type GroupRow = {
  id: string;
  name: string;
  kind: "section" | "batch";
  class_level: number | null;
  class_teacher_id: string | null;
  class_teacher_name: string | null;
  students: number;
};

export async function listGroups(tx: Tx, orgId: string, yearId: string): Promise<GroupRow[]> {
  return tx.query<GroupRow>(
    `select g.id, g.name, g.kind, g.class_level, g.class_teacher_id,
            coalesce(p.full_name, p.email) as class_teacher_name,
            (select count(*)::int from public.enrollments e join public.students st on st.id=e.student_id and st.status='active' where e.group_id = g.id) as students
     from public.groups g left join public.profiles p on p.id = g.class_teacher_id
     where g.org_id = $1 and g.academic_year_id = $2
     order by g.class_level nulls last, g.name`,
    [orgId, yearId],
  );
}

export async function listSubjects(tx: Tx, orgId: string) {
  return tx.query<{ id: string; name: string; in_use: number }>(
    `select s.id, s.name, (select count(*)::int from public.teacher_assignments ta where ta.subject_id = s.id) as in_use
     from public.subjects s where s.org_id = $1 order by s.name`,
    [orgId],
  );
}

export type TeacherRow = {
  user_id: string;
  name: string | null;
  email: string | null;
  status: "active" | "disabled";
  is_admin: boolean;
  class_teacher_of: string | null;
};

export async function listTeachers(tx: Tx, orgId: string): Promise<TeacherRow[]> {
  return tx.query<TeacherRow>(
    `select m.user_id, p.full_name as name, p.email, m.status,
            exists (select 1 from public.memberships a where a.org_id = m.org_id and a.user_id = m.user_id
                    and a.role = 'admin' and a.status = 'active') as is_admin,
            (select string_agg(g.name, ', ' order by g.name) from public.groups g
              where g.org_id = m.org_id and g.class_teacher_id = m.user_id) as class_teacher_of
     from public.memberships m join public.profiles p on p.id = m.user_id
     where m.org_id = $1 and m.role = 'teacher'
     order by m.status, coalesce(p.full_name, p.email)`,
    [orgId],
  );
}

/** Staff who can be given classes: teachers, plus admins who also teach. */
export async function listStaff(tx: Tx, orgId: string) {
  return tx.query<{ user_id: string; label: string }>(
    `select distinct on (m.user_id) m.user_id, coalesce(p.full_name, p.email) as label
     from public.memberships m join public.profiles p on p.id = m.user_id
     where m.org_id = $1 and m.role in ('teacher', 'admin') and m.status = 'active'
     order by m.user_id`,
    [orgId],
  );
}

export async function listPendingInvites(tx: Tx, orgId: string) {
  return tx.query<{ id: string; email: string; role: string; created_at: Date }>(
    "select id, email, role, created_at from public.invitations where org_id = $1 and status = 'pending' order by created_at desc",
    [orgId],
  );
}

export async function listAssignments(tx: Tx, orgId: string) {
  return tx.query<{ id: string; teacher: string; group_name: string; subject: string }>(
    `select ta.id, coalesce(p.full_name, p.email) as teacher, g.name as group_name, s.name as subject
     from public.teacher_assignments ta
     join public.profiles p on p.id = ta.teacher_id
     join public.groups g on g.id = ta.group_id
     join public.subjects s on s.id = ta.subject_id
     where ta.org_id = $1
     order by g.class_level nulls last, g.name, s.name`,
    [orgId],
  );
}

export type StudentRow = {
  id: string;
  admission_no: string;
  full_name: string;
  roll_no: string | null;
  status: "active" | "left";
  group_name: string | null;
  parents_approved: number;
  parents_pending: number;
};

export async function listStudents(
  tx: Tx,
  orgId: string,
  yearId: string,
  filter: { q?: string; groupId?: string; limit?: number },
): Promise<StudentRow[]> {
  return tx.query<StudentRow>(
    `select s.id, s.admission_no, s.full_name, s.roll_no, s.status, g.name as group_name,
            (select count(*)::int from public.parent_links pl where pl.student_id = s.id and pl.status = 'approved') as parents_approved,
            (select count(*)::int from public.parent_links pl where pl.student_id = s.id and pl.status = 'pending') as parents_pending
     from public.students s
     left join public.enrollments e on e.student_id = s.id and e.academic_year_id = $2
     left join public.groups g on g.id = e.group_id
     where s.org_id = $1
       and ($3::text is null or s.full_name ilike '%' || $3 || '%' or s.admission_no ilike '%' || $3 || '%')
       and ($4::uuid is null or g.id = $4)
     order by g.class_level nulls last, g.name nulls last, s.roll_no nulls last, s.full_name
     limit $5`,
    [orgId, yearId, filter.q || null, filter.groupId || null, filter.limit ?? 300],
  );
}

export type ParentRequestRow = {
  id: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  relationship: string;
  requested_at: Date;
  decided_at: Date | null;
  decision_reason: string | null;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  student_name: string;
  admission_no: string;
  group_name: string | null;
  siblings_linked: number;
};

/** Parent link requests the viewer may see (RLS: admin = all, class teacher = own section). */
export async function listParentRequests(tx: Tx, orgId: string, classOnly = false): Promise<ParentRequestRow[]> {
  return tx.query<ParentRequestRow>(
    `select pl.id, pl.status, pl.relationship, pl.requested_at, pl.decided_at, pl.decision_reason,
            p.full_name as parent_name, p.email as parent_email, p.phone as parent_phone,
            s.full_name as student_name, s.admission_no,
            (select g.name from public.enrollments e join public.groups g on g.id = e.group_id
              where e.student_id = s.id order by e.created_at desc limit 1) as group_name,
            (select count(*)::int from public.parent_links o
              where o.student_id = pl.student_id and o.status = 'approved' and o.id <> pl.id) as siblings_linked
     from public.parent_links pl
     join public.students s on s.id = pl.student_id
     left join public.profiles p on p.id = pl.parent_id
     where pl.org_id = $1
       and (not $2::boolean or (pl.status='pending' and pl.student_id in (select public.my_class_teacher_student_ids())))
     order by (pl.status = 'pending') desc, pl.requested_at desc
     limit 200`,
    [orgId, classOnly],
  );
}
