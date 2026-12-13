-- Skoolix AI: core tables (Week 1)
-- Rule: every table carries org_id (profiles is the one user-level exception,
-- see docs/decisions.md). RLS is switched on in 0002_security.sql.
-- Composite foreign keys (id, org_id) make it impossible to link a row of
-- organisation A to a row of organisation B, even for an admin.

create schema if not exists private;
revoke all on schema private from public;

-- Organisations ----------------------------------------------------------
create table public.organizations (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid generated always as (id) stored,
  type               text not null check (type in ('school', 'coaching')),
  name               text not null check (char_length(name) between 2 and 120),
  join_code          text not null unique check (join_code ~ '^[A-Z0-9]{6}$'),
  primary_color      text not null default '#15707A' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo               bytea check (logo is null or octet_length(logo) <= 300000),
  logo_mime          text check (logo_mime is null or logo_mime in ('image/png', 'image/jpeg', 'image/webp')),
  setup_completed_at timestamptz,
  created_by         uuid,
  created_at         timestamptz not null default now()
);

-- Profiles (one per login, across organisations) ---------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  email             text check (email is null or email = lower(email)),
  full_name         text check (full_name is null or char_length(full_name) <= 120),
  phone             text check (phone is null or phone ~ '^\+?[0-9]{10,13}$'),
  preferred_locale  text not null default 'en' check (preferred_locale in ('en', 'hi')),
  is_platform_admin boolean not null default false,
  created_at        timestamptz not null default now()
);

-- Roles per organisation -------------------------------------------------
create table public.memberships (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null check (role in ('admin', 'teacher', 'parent')),
  status     text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id, role)
);
create index memberships_user_idx on public.memberships (user_id);

-- Staff invitations (admin / teacher) by email ---------------------------
create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations (id) on delete cascade,
  email       text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role        text not null check (role in ('admin', 'teacher')),
  status      text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index invitations_one_pending
  on public.invitations (org_id, email, role) where status = 'pending';

-- Academic years (April to March) ------------------------------------------
create table public.academic_years (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  label      text not null check (label ~ '^\d{4}-\d{2}$'),
  starts_on  date not null,
  ends_on    date not null check (ends_on > starts_on),
  is_current boolean not null default false,
  unique (org_id, label),
  unique (id, org_id)
);
create unique index academic_years_one_current
  on public.academic_years (org_id) where is_current;

-- Groups: a section (school) or a batch (coaching) -------------------------
create table public.groups (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  academic_year_id uuid not null,
  kind             text not null check (kind in ('section', 'batch')),
  name             text not null check (char_length(name) between 1 and 60),
  class_level      smallint check (class_level between 1 and 12),
  class_teacher_id uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  unique (id, org_id),
  foreign key (academic_year_id, org_id) references public.academic_years (id, org_id) on delete cascade
);
create unique index groups_unique_name
  on public.groups (org_id, academic_year_id, lower(name));

-- Students (minimum data: no photo, address, religion, caste, Aadhaar) ------
create table public.students (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  admission_no text not null check (char_length(admission_no) between 1 and 30),
  full_name    text not null check (char_length(full_name) between 1 and 120),
  roll_no      text check (roll_no is null or char_length(roll_no) <= 10),
  status       text not null default 'active' check (status in ('active', 'left')),
  created_at   timestamptz not null default now(),
  unique (org_id, admission_no),
  unique (id, org_id)
);

create table public.enrollments (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations (id) on delete cascade,
  student_id       uuid not null,
  group_id         uuid not null,
  academic_year_id uuid not null,
  created_at       timestamptz not null default now(),
  unique (student_id, academic_year_id),
  foreign key (student_id, org_id) references public.students (id, org_id) on delete cascade,
  foreign key (group_id, org_id) references public.groups (id, org_id) on delete cascade,
  foreign key (academic_year_id, org_id) references public.academic_years (id, org_id) on delete cascade
);
create index enrollments_group_idx on public.enrollments (group_id);

-- Parent to child links (access only when status = approved) ---------------
create table public.parent_links (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  parent_id    uuid not null references public.profiles (id) on delete cascade,
  student_id   uuid not null,
  relationship text not null check (relationship in ('mother', 'father', 'guardian')),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  requested_at timestamptz not null default now(),
  decided_by   uuid references public.profiles (id) on delete set null,
  decided_at   timestamptz,
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 300),
  unique (parent_id, student_id),
  foreign key (student_id, org_id) references public.students (id, org_id) on delete cascade
);
create index parent_links_student_idx on public.parent_links (student_id);

-- Consent records (append-only: a withdrawal is a new row) -----------------
-- Not bundled (PRD 16.1): the privacy notice is required; AI checking of
-- copies and WhatsApp alerts are separate, optional choices.
create table public.consents (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  scope          text not null check (scope in ('privacy_notice', 'ai_checking', 'whatsapp_alerts')),
  notice_version text not null check (char_length(notice_version) between 1 and 40),
  action         text not null check (action in ('accepted', 'withdrawn')),
  created_at     timestamptz not null default now()
);
create index consents_user_org_idx on public.consents (user_id, org_id, scope, created_at desc);

-- Subjects and teacher assignments -----------------------------------------
create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);
create unique index subjects_unique_name on public.subjects (org_id, lower(name));

create table public.teacher_assignments (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  group_id   uuid not null,
  subject_id uuid not null,
  created_at timestamptz not null default now(),
  unique (teacher_id, group_id, subject_id),
  foreign key (group_id, org_id) references public.groups (id, org_id) on delete cascade,
  foreign key (subject_id, org_id) references public.subjects (id, org_id) on delete cascade
);
create index teacher_assignments_teacher_idx on public.teacher_assignments (teacher_id);

-- Audit log (append-only; protected in 0003_audit.sql) ----------------------
-- No foreign key on org_id on purpose: history outlives the rows it describes.
create table public.audit_log (
  id         bigint generated always as identity primary key,
  org_id     uuid not null,
  actor_id   uuid,
  action     text not null,
  table_name text not null,
  row_id     uuid,
  details    jsonb not null default '{}'::jsonb,
  ip         text,
  created_at timestamptz not null default now()
);
create index audit_log_org_idx on public.audit_log (org_id, created_at desc);

-- Rate limits live in the private schema (never reachable by app users) ----
create table private.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

-- Login attempts (success and failure). Not organisation data, so it lives in
-- the private schema. The email is stored only as a keyed hash.
create table private.auth_events (
  id         bigint generated always as identity primary key,
  user_id    uuid,
  email_hash text not null,
  outcome    text not null check (outcome in ('code_sent', 'login_ok', 'login_failed', 'locked', 'logout')),
  ip         text,
  created_at timestamptz not null default now()
);
