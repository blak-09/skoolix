create or replace function public.claim_invitations()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_count integer := 0;
  r record;
begin
  select lower(u.email) into v_email from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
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

-- Server-only application sessions reference verified provider identities.
create table private.web_sessions (
 digest text primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 provider_session uuid,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 check (expires_at > created_at)
);
create index web_sessions_user on private.web_sessions(user_id);
create index web_sessions_expiry on private.web_sessions(expires_at);
create table private.account_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 disabled boolean not null default false,
 updates boolean not null default false,
 deletion_requested_at timestamptz,
 avatar bytea check(octet_length(avatar) <= 262144),
 onboarded_at timestamptz
);
create table private.leads (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 kind text not null check(kind in ('demo','quote')),
 name text not null, email text not null, phone text not null, org text not null,
 details jsonb not null,
 status text not null default 'new' check(status in ('new','contacted','scheduled','completed','converted','rejected')),
 scheduled_at timestamptz, notes text not null default '' check(length(notes)<=4000),
 check(status<>'scheduled' or scheduled_at is not null)
);
create index leads_list on private.leads(status,created_at desc);
create index leads_created on private.leads(created_at desc);
create table private.delivery (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid references private.leads(id) on delete cascade,
 recipient text not null, template text not null, body text not null,
 attempts int not null default 0, next_at timestamptz not null default now(),
 sent_at timestamptz, failure text, created_at timestamptz not null default now()
);
create index delivery_pending on private.delivery(next_at) where sent_at is null;
create table private.activity (
 id bigint generated always as identity primary key, actor uuid, event text not null, target uuid,
 created_at timestamptz not null default now()
);
create index activity_owner on private.activity(actor,created_at desc);
alter table private.web_sessions enable row level security;
alter table private.account_settings enable row level security;
alter table private.leads enable row level security;
alter table private.delivery enable row level security;
alter table private.activity enable row level security;
revoke all on private.web_sessions,private.account_settings,private.leads,private.delivery,private.activity from public,anon,authenticated;

-- Opt-in, generic updates are queued atomically with a teacher release.
alter table private.delivery add column family_link uuid references public.parent_links(id) on delete cascade;
alter table private.delivery add column test_copy uuid references public.test_copies(id) on delete cascade;
alter table private.delivery add column homework uuid references public.homework_submissions(id) on delete cascade;

create function private.notify_release() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  is_test boolean := tg_table_name='test_copies';
begin
  if new.status=old.status then return new; end if;
  if is_test then
    delete from private.delivery where test_copy=new.id and sent_at is null;
    if new.status<>'published' or new.approved_by is null then return new; end if;
  else
    delete from private.delivery where homework=new.id and sent_at is null;
    if new.status<>'checked' or new.checked_by is null or new.checked_by_kind<>'teacher' then return new; end if;
  end if;
  insert into private.delivery(recipient,template,body,family_link,test_copy,homework)
  select p.email,'result','A teacher-reviewed result is available. Sign in to Skoolix to view it privately.',l.id,
    case when is_test then new.id end, case when not is_test then new.id end
  from public.parent_links l join public.profiles p on p.id=l.parent_id
  join private.account_settings a on a.user_id=p.id
  where l.org_id=new.org_id and l.student_id=new.student_id and l.status='approved'
    and a.updates and not a.disabled and p.email is not null;
  return new;
end;
$$;
revoke all on function private.notify_release() from public,anon,authenticated;
create trigger notify_test_release after update of status on public.test_copies
for each row execute function private.notify_release();
create trigger notify_homework_release after update of status on public.homework_submissions
for each row execute function private.notify_release();

create table private.platform_settings (
  singleton boolean primary key default true check (singleton),
  accept_requests boolean not null default true
);
alter table private.platform_settings enable row level security;
revoke all on private.platform_settings from public, anon, authenticated;
insert into private.platform_settings default values;
