-- Applied by the Skoolix runner after the existing Supabase migrations.
-- A provider-confirmed flag is not proof of mailbox ownership under password-only signup.
create or replace function public.claim_invitations() returns integer
language sql security invoker set search_path='' as $$ select 0 $$;

create table private.staff_passes (
  invitation uuid primary key references public.invitations(id) on delete cascade,
  digest text not null unique, expires_at timestamptz not null, used_at timestamptz,
  org_id uuid not null references public.organizations(id),
  group_id uuid, subject_id uuid,
  foreign key (group_id,org_id) references public.groups(id,org_id),
  foreign key (subject_id,org_id) references public.subjects(id,org_id),
  check ((group_id is null) = (subject_id is null))
);
create table private.staff_details (
  org_id uuid not null, user_id uuid not null, role text not null check(role in ('teacher','admin')),
  designation text not null, employee_id text, language text not null,
  primary key(org_id,user_id,role),
  foreign key(org_id,user_id,role) references public.memberships(org_id,user_id,role)
);
create table private.reset_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(), issued_by uuid references public.profiles(id),
  digest text unique, expires_at timestamptz, used_at timestamptz
);
create unique index one_open_reset on private.reset_requests(user_id) where used_at is null;
create table private.school_setup (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  lead_id uuid unique references private.leads(id), details jsonb not null default '{}',
  step integer not null default 1 check(step between 1 and 8), updated_at timestamptz not null default now()
);
alter table private.staff_passes enable row level security;
alter table private.staff_details enable row level security;
alter table private.reset_requests enable row level security;
alter table private.school_setup enable row level security;
revoke all on private.staff_passes, private.staff_details, private.reset_requests, private.school_setup from public,anon,authenticated;
alter table private.leads drop constraint leads_status_check;
alter table private.leads add constraint leads_status_check check(status in ('new','contacted','scheduled','completed','approved','pilot','converted','rejected'));
create index leads_recent_email on private.leads(email,created_at desc);

-- The public entry points return only the calling school's setup details.
create function public.read_school_setup(school uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select details from private.school_setup where org_id=school and public.is_org_admin(school)
$$;
create function public.save_school_setup(school uuid, profile jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.is_org_admin(school) is not true or jsonb_typeof(profile)<>'object' or octet_length(profile::text)>6000 then
    raise exception 'Access denied' using errcode='42501';
  end if;
  insert into private.school_setup(org_id,details,step) values(school,profile,2)
    on conflict(org_id) do update set details=excluded.details,updated_at=now();
  insert into private.activity(actor,event,target) values(auth.uid(),'school_profile_saved',school);
end;
$$;
revoke all on function public.read_school_setup(uuid), public.save_school_setup(uuid,jsonb) from public,anon;
grant execute on function public.read_school_setup(uuid), public.save_school_setup(uuid,jsonb) to authenticated;

-- School staff may change teacher status but cannot create or rewrite memberships directly.
revoke insert,update,delete on public.memberships from authenticated;
grant update(status) on public.memberships to authenticated;
alter policy memberships_admin_write on public.memberships
  using (role='teacher' and public.is_org_admin(org_id))
  with check (role='teacher' and public.is_org_admin(org_id));
revoke update,delete on public.invitations from authenticated;
grant update(status) on public.invitations to authenticated;
alter policy invitations_admin on public.invitations
  using (role='teacher' and status='pending' and public.is_org_admin(org_id))
  with check (role='teacher' and status in ('pending','revoked') and public.is_org_admin(org_id));

create policy teacher_invite_history on public.invitations for select to authenticated
  using (role='teacher' and public.is_org_admin(org_id));
