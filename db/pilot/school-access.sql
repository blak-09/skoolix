-- Only the server reads requests. A school code alone never grants membership.
create table private.teacher_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null
);
create unique index teacher_pending on private.teacher_requests(org_id,user_id) where status='pending';
create index teacher_own_requests on private.teacher_requests(user_id,requested_at desc);
alter table private.teacher_requests enable row level security;
revoke all on private.teacher_requests from public, anon, authenticated;

-- Keep the existing consent and audit workflow, with decisions restricted to school admins.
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
  if v_is_admin is not true then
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
create function public.teacher_requests_for_admin(school uuid)
returns table(id uuid, full_name text, email text)
language sql stable security definer set search_path='' as $$
  select r.id,p.full_name,p.email from private.teacher_requests r join public.profiles p on p.id=r.user_id
  where r.org_id=school and public.is_org_admin(school) and r.status='pending' order by r.requested_at;
$$;
create function public.my_teaching_requests()
returns table(name text,status text)
language sql stable security definer set search_path='' as $$
  select distinct on (o.id) o.name,r.status from private.teacher_requests r
  join public.organizations o on o.id=r.org_id where r.user_id=auth.uid()
  order by o.id,r.requested_at desc;
$$;
revoke all on function public.teacher_requests_for_admin(uuid),public.my_teaching_requests() from public,anon;
grant execute on function public.teacher_requests_for_admin(uuid),public.my_teaching_requests() to authenticated;
