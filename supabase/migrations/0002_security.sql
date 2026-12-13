-- Skoolix AI: Row Level Security (Week 1)
-- Access is decided here, in the database, never only in screens.
-- Helper functions are SECURITY DEFINER so policies do not recurse into each
-- other's RLS. Each one only ever answers about the calling user (auth.uid()).

-- Helpers -------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_platform_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.has_role(p_org uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org and m.user_id = auth.uid()
      and m.status = 'active' and m.role = any (p_roles)
  );
$$;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role(p_org, array['admin']);
$$;

-- Groups where I am class teacher (needs an active teacher or admin membership).
create or replace function public.my_class_teacher_group_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select g.id from public.groups g
  where g.class_teacher_id = auth.uid()
    and public.has_role(g.org_id, array['teacher', 'admin']);
$$;

-- Groups I teach: class teacher of, or assigned a subject in.
create or replace function public.my_teacher_group_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select ta.group_id from public.teacher_assignments ta
  where ta.teacher_id = auth.uid() and public.has_role(ta.org_id, array['teacher', 'admin'])
  union
  select public.my_class_teacher_group_ids();
$$;

create or replace function public.my_teacher_student_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select e.student_id from public.enrollments e
  where e.group_id in (select public.my_teacher_group_ids());
$$;

create or replace function public.my_class_teacher_student_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select e.student_id from public.enrollments e
  where e.group_id in (select public.my_class_teacher_group_ids());
$$;

-- Children I am an APPROVED parent of. Pending, rejected, revoked: nothing.
create or replace function public.my_parent_student_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select pl.student_id from public.parent_links pl
  where pl.parent_id = auth.uid() and pl.status = 'approved'
    and public.has_role(pl.org_id, array['parent']);
$$;

create or replace function public.my_parent_group_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select e.group_id from public.enrollments e
  where e.student_id in (select public.my_parent_student_ids());
$$;

-- Profiles I may see: my own; admins see members of their org; teachers see
-- staff of their org and parents of the students they teach.
create or replace function public.can_see_profile(p_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_profile = auth.uid()
    or exists (
      select 1 from public.memberships me join public.memberships them on them.org_id = me.org_id
      where me.user_id = auth.uid() and me.status = 'active' and me.role = 'admin'
        and them.user_id = p_profile
    )
    or exists (
      select 1 from public.memberships me join public.memberships them on them.org_id = me.org_id
      where me.user_id = auth.uid() and me.status = 'active' and me.role = 'teacher'
        and them.user_id = p_profile and them.role in ('teacher', 'admin')
    )
    or exists (
      select 1 from public.parent_links pl
      where pl.parent_id = p_profile
        and pl.student_id in (select public.my_teacher_student_ids())
    );
$$;

-- Switch RLS on for every table ---------------------------------------------
alter table public.organizations       enable row level security;
alter table public.profiles            enable row level security;
alter table public.memberships         enable row level security;
alter table public.invitations         enable row level security;
alter table public.academic_years      enable row level security;
alter table public.groups              enable row level security;
alter table public.students            enable row level security;
alter table public.enrollments         enable row level security;
alter table public.parent_links        enable row level security;
alter table public.consents            enable row level security;
alter table public.subjects            enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.audit_log           enable row level security;
alter table private.rate_limits        enable row level security;
alter table private.auth_events        enable row level security;

-- Policies ------------------------------------------------------------------
-- organizations
create policy org_select on public.organizations for select to authenticated
  using (public.has_role(id, array['admin', 'teacher', 'parent']) or public.is_platform_admin());
create policy org_update on public.organizations for update to authenticated
  using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (public.can_see_profile(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- memberships
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.is_org_admin(org_id));
create policy memberships_admin_write on public.memberships for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- invitations
create policy invitations_admin on public.invitations for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- academic_years
create policy years_select on public.academic_years for select to authenticated
  using (public.has_role(org_id, array['admin', 'teacher', 'parent']));
create policy years_admin_write on public.academic_years for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- groups
create policy groups_select on public.groups for select to authenticated
  using (
    public.is_org_admin(org_id)
    or id in (select public.my_teacher_group_ids())
    or id in (select public.my_parent_group_ids())
  );
create policy groups_admin_write on public.groups for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- students
create policy students_select on public.students for select to authenticated
  using (
    public.is_org_admin(org_id)
    or id in (select public.my_teacher_student_ids())
    or id in (select public.my_parent_student_ids())
  );
create policy students_admin_write on public.students for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- enrollments
create policy enrollments_select on public.enrollments for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or student_id in (select public.my_parent_student_ids())
  );
create policy enrollments_admin_write on public.enrollments for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- parent_links: read only here; every change goes through
-- request_parent_link / decide_parent_link (0004_functions.sql).
create policy parent_links_select on public.parent_links for select to authenticated
  using (
    parent_id = auth.uid()
    or public.is_org_admin(org_id)
    or student_id in (select public.my_class_teacher_student_ids())
  );

-- consents: read only here; written by record_consent().
create policy consents_select on public.consents for select to authenticated
  using (user_id = auth.uid() or public.is_org_admin(org_id));

-- subjects
create policy subjects_select on public.subjects for select to authenticated
  using (public.has_role(org_id, array['admin', 'teacher', 'parent']));
create policy subjects_admin_write on public.subjects for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- teacher_assignments
create policy assignments_select on public.teacher_assignments for select to authenticated
  using (public.is_org_admin(org_id) or teacher_id = auth.uid());
create policy assignments_admin_write on public.teacher_assignments for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

-- audit_log: admins read their own organisation; nobody writes directly.
create policy audit_select on public.audit_log for select to authenticated
  using (public.is_org_admin(org_id));

-- private.rate_limits and private.auth_events: RLS on and no policies, so no
-- app user can reach them. Only the server's system connection uses them.

-- Grants --------------------------------------------------------------------
-- Start from nothing, then grant only what each table needs. RLS still applies.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all tables in schema private from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to authenticated;
grant select on all tables in schema public to authenticated;

grant insert, update, delete on
  public.memberships, public.invitations, public.academic_years, public.groups,
  public.students, public.enrollments, public.subjects, public.teacher_assignments
to authenticated;

-- Column-level: an admin may edit branding but not the join code or ids.
grant update (name, type, primary_color, logo, logo_mime, setup_completed_at)
  on public.organizations to authenticated;
-- A user may edit their own name, phone and language, never is_platform_admin.
grant update (full_name, phone, preferred_locale) on public.profiles to authenticated;

-- Functions: nobody by default, then only what the app calls.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_platform_admin(), public.has_role(uuid, text[]), public.is_org_admin(uuid),
  public.my_class_teacher_group_ids(), public.my_teacher_group_ids(),
  public.my_teacher_student_ids(), public.my_class_teacher_student_ids(),
  public.my_parent_student_ids(), public.my_parent_group_ids(),
  public.can_see_profile(uuid)
to authenticated;
