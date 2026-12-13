-- Skoolix AI: audit log and integrity triggers (Week 1)

-- Audit: one row per insert / update / delete on important tables. -----------
-- details holds the names of changed columns, plus old and new values for
-- status-like fields (status, role, scope...). Free text such as names is not
-- copied into the log, so the log itself does not spread personal data.
-- The caller's IP is passed by the server in the app.client_ip setting.
create or replace function private.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old     jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'logo' end;
  v_new     jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'logo' end;
  v_row     jsonb := coalesce(v_new, v_old);
  v_details jsonb := '{}'::jsonb;
  v_changed text[];
  k         text;
  tracked   text[] := array[
    'status', 'role', 'kind', 'type', 'scope', 'action', 'notice_version', 'is_current',
    'class_teacher_id', 'group_id', 'subject_id', 'teacher_id', 'student_id', 'parent_id',
    'user_id', 'decided_by', 'academic_year_id', 'primary_color', 'class_level'];
begin
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_changed
    from jsonb_each(v_new) n where n.value is distinct from v_old -> n.key;
    if (to_jsonb(old) -> 'logo') is distinct from (to_jsonb(new) -> 'logo') then
      v_changed := array_append(coalesce(v_changed, '{}'), 'logo');
    end if;
    if v_changed is null then
      return new;
    end if;
    v_details := jsonb_build_object('changed', to_jsonb(v_changed));
    foreach k in array tracked loop
      if k = any (v_changed) then
        v_details := v_details || jsonb_build_object(k, jsonb_build_object('from', v_old -> k, 'to', v_new -> k));
      end if;
    end loop;
  else
    foreach k in array tracked loop
      if v_row ? k then
        v_details := v_details || jsonb_build_object(k, v_row -> k);
      end if;
    end loop;
  end if;

  insert into public.audit_log (org_id, actor_id, action, table_name, row_id, details, ip)
  values (
    (v_row ->> 'org_id')::uuid, auth.uid(), lower(tg_op), tg_table_name,
    (v_row ->> 'id')::uuid, v_details, nullif(current_setting('app.client_ip', true), '')
  );
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'organizations', 'memberships', 'invitations', 'academic_years', 'groups', 'students',
    'enrollments', 'parent_links', 'consents', 'subjects', 'teacher_assignments']
  loop
    execute format(
      'create trigger audit_%1$s after insert or update or delete on public.%1$I
         for each row execute function private.audit_row()', t);
  end loop;
end;
$$;

-- The audit log is append-only, even for the table owner. ------------------
create or replace function private.audit_log_is_append_only()
returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end;
$$;

create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function private.audit_log_is_append_only();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.audit_log_is_append_only();

-- Consents are append-only too: withdrawing consent is a new row. ----------
create trigger consents_no_update before update or delete on public.consents
  for each row execute function private.audit_log_is_append_only();

-- Integrity: teachers must really be staff of the same organisation. -------
create or replace function private.check_staff_member()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  v_user := (to_jsonb(new) ->> tg_argv[0])::uuid;
  if v_user is not null and not exists (
    select 1 from public.memberships m
    where m.org_id = new.org_id and m.user_id = v_user
      and m.status = 'active' and m.role in ('teacher', 'admin')
  ) then
    raise exception 'not_staff_of_org' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger groups_class_teacher_is_staff before insert or update of class_teacher_id, org_id
  on public.groups for each row execute function private.check_staff_member('class_teacher_id');
create trigger assignments_teacher_is_staff before insert or update of teacher_id, org_id
  on public.teacher_assignments for each row execute function private.check_staff_member('teacher_id');

-- An enrollment's year must match its group's year. -------------------------
create or replace function private.check_enrollment_year()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.groups g
    where g.id = new.group_id and g.academic_year_id = new.academic_year_id
  ) then
    raise exception 'enrollment_year_mismatch' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger enrollments_year_matches before insert or update on public.enrollments
  for each row execute function private.check_enrollment_year();

-- Never remove the last active admin of an organisation. --------------------
create or replace function private.keep_one_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'admin' or new.status <> 'active')
     and exists (select 1 from public.organizations o where o.id = old.org_id)
     and not exists (
       select 1 from public.memberships m
       where m.org_id = old.org_id and m.role = 'admin' and m.status = 'active' and m.id <> old.id
     )
  then
    raise exception 'last_admin' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger memberships_keep_one_admin before update or delete on public.memberships
  for each row execute function private.keep_one_admin();
