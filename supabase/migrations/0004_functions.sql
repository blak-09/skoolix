-- Skoolix AI: server-side actions with their own permission checks (Week 1)
-- These are SECURITY DEFINER: each one checks who is calling before acting.

-- Academic year label for a date: April to March. 2026-12-13 -> '2026-27'.
create or replace function public.academic_year_start(p_day date)
returns date language sql immutable set search_path = '' as $$
  select make_date(
    case when extract(month from p_day) >= 4 then extract(year from p_day)::int
         else extract(year from p_day)::int - 1 end, 4, 1);
$$;

create or replace function public.academic_year_label(p_day date)
returns text language sql immutable set search_path = '' as $$
  select to_char(public.academic_year_start(p_day), 'YYYY') || '-' ||
         to_char(public.academic_year_start(p_day) + interval '1 year', 'YY');
$$;

-- Six characters, no look-alikes (no O/0, I/1, L).
create or replace function private.new_join_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.organizations where join_code = v_code);
  end loop;
  return v_code;
end;
$$;

-- First login: create my profile from my verified auth account. -------------
create or replace function public.ensure_my_profile()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  insert into public.profiles (id, email, phone)
  select u.id, lower(u.email), null from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
end;
$$;

-- Staff invitations whose email matches my verified email become memberships.
create or replace function public.claim_invitations()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_count integer := 0;
  r record;
begin
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid();
  if v_email is null then
    return 0;
  end if;
  for r in
    select * from public.invitations i
    where i.email = v_email and i.status = 'pending'
    for update
  loop
    insert into public.memberships (org_id, user_id, role)
    values (r.org_id, auth.uid(), r.role)
    on conflict (org_id, user_id, role) do update set status = 'active';
    update public.invitations set status = 'accepted', accepted_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Platform admin creates an organisation and invites its first admin. -------
create or replace function public.create_organization(p_name text, p_type text, p_admin_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_start date := public.academic_year_start(current_date);
begin
  if not public.is_platform_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  insert into public.organizations (type, name, join_code, created_by)
  values (p_type, trim(p_name), private.new_join_code(), auth.uid())
  returning id into v_org;

  insert into public.academic_years (org_id, label, starts_on, ends_on, is_current)
  values (v_org, public.academic_year_label(current_date), v_start,
          (v_start + interval '1 year' - interval '1 day')::date, true);

  insert into public.subjects (org_id, name)
  select v_org, s from unnest(array['Mathematics', 'Science', 'English', 'Hindi', 'Social Science']) s;

  insert into public.invitations (org_id, email, role, invited_by)
  values (v_org, lower(trim(p_admin_email)), 'admin', auth.uid());

  return v_org;
end;
$$;

-- Parent join: the organisation's public face for a join code. -------------
create or replace function public.lookup_join_code(p_code text)
returns table (org_id uuid, name text, type text, primary_color text)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.type, o.primary_color
  from public.organizations o
  where o.join_code = upper(trim(p_code)) and auth.uid() is not null;
$$;

-- Parent join: record consent choices, before any link can exist. -----------
-- The privacy notice is required. AI checking and WhatsApp are separate choices.
create or replace function public.accept_notice_by_code(
  p_code text, p_version text, p_ai_checking boolean, p_whatsapp boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select o.id into v_org from public.organizations o where o.join_code = upper(trim(p_code));
  if v_org is null then
    raise exception 'no_match' using errcode = 'P0002';
  end if;
  insert into public.consents (org_id, user_id, scope, notice_version, action)
  values (v_org, auth.uid(), 'privacy_notice', p_version, 'accepted');
  insert into public.consents (org_id, user_id, scope, notice_version, action)
  values (v_org, auth.uid(), 'ai_checking', p_version,
          case when p_ai_checking then 'accepted' else 'withdrawn' end);
  insert into public.consents (org_id, user_id, scope, notice_version, action)
  values (v_org, auth.uid(), 'whatsapp_alerts', p_version,
          case when p_whatsapp then 'accepted' else 'withdrawn' end);
  return v_org;
end;
$$;

create or replace function public.has_current_consent(p_org uuid, p_user uuid, p_scope text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select c.action = 'accepted' from public.consents c
    where c.org_id = p_org and c.user_id = p_user and c.scope = p_scope
    order by c.created_at desc, c.id desc limit 1
  ), false);
$$;

-- Parent join: ask to be linked to a child. Fails without consent. ----------
-- A wrong code and a wrong admission number give the same answer, so nobody
-- can use this to find out which admission numbers exist.
create or replace function public.request_parent_link(
  p_code text, p_admission_no text, p_relationship text, p_full_name text, p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_org     uuid;
  v_student uuid;
  v_status  text;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select o.id into v_org from public.organizations o where o.join_code = upper(trim(p_code));
  if v_org is not null then
    select s.id into v_student from public.students s
    where s.org_id = v_org and s.admission_no = trim(p_admission_no) and s.status = 'active';
  end if;
  if v_student is null then
    raise exception 'no_match' using errcode = 'P0002';
  end if;

  if not public.has_current_consent(v_org, auth.uid(), 'privacy_notice') then
    raise exception 'consent_required' using errcode = '42501';
  end if;

  if (select count(*) from public.parent_links pl
      where pl.student_id = v_student and pl.status in ('pending', 'approved')
        and pl.parent_id <> auth.uid()) >= 4 then
    raise exception 'too_many_links' using errcode = '23514';
  end if;

  update public.profiles
  set full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
      phone = coalesce(nullif(trim(p_phone), ''), phone)
  where id = auth.uid();

  insert into public.memberships (org_id, user_id, role)
  values (v_org, auth.uid(), 'parent')
  on conflict (org_id, user_id, role) do nothing;

  insert into public.parent_links (org_id, parent_id, student_id, relationship)
  values (v_org, auth.uid(), v_student, p_relationship)
  on conflict (parent_id, student_id) do update
    set status = 'pending', relationship = excluded.relationship, requested_at = now(),
        decided_by = null, decided_at = null, decision_reason = null
    where public.parent_links.status in ('rejected', 'revoked');

  select pl.status into v_status from public.parent_links pl
  where pl.parent_id = auth.uid() and pl.student_id = v_student;
  return v_status;
end;
$$;

-- Approve or reject a parent link: org admin, or the child's class teacher. -
create or replace function public.decide_parent_link(p_link uuid, p_decision text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l public.parent_links;
  v_is_admin boolean;
begin
  select * into l from public.parent_links where id = p_link for update;
  if l.id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_is_admin := public.is_org_admin(l.org_id);
  if not v_is_admin and l.student_id not in (select public.my_class_teacher_student_ids()) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if p_decision in ('approved', 'rejected') then
    if l.status <> 'pending' then
      raise exception 'not_pending' using errcode = '23514';
    end if;
    if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
      raise exception 'reason_required' using errcode = '23514';
    end if;
  elsif p_decision = 'revoked' then
    if not v_is_admin or l.status <> 'approved' then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
  else
    raise exception 'bad_decision' using errcode = '22023';
  end if;

  update public.parent_links
  set status = p_decision, decided_by = auth.uid(), decided_at = now(),
      decision_reason = nullif(trim(p_reason), '')
  where id = p_link;
end;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.academic_year_start(date), public.academic_year_label(date),
  public.ensure_my_profile(), public.claim_invitations(),
  public.create_organization(text, text, text), public.lookup_join_code(text),
  public.accept_notice_by_code(text, text, boolean, boolean),
  public.request_parent_link(text, text, text, text, text),
  public.decide_parent_link(uuid, text, text)
to authenticated;
-- has_current_consent is internal: not granted to app users.
