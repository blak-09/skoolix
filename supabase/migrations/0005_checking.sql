-- Skoolix AI: homework and tests with automatic AI checking (Week 3 and 4 core)
--
-- The flow, built to need as little of the teacher's time as possible:
--   1. The teacher posts homework or a test ONCE, with its answer key.
--   2. A parent (child mode), the scan corner or the teacher uploads photos of a copy.
--      start_submission / add_test_copy + add_copy_files save it and queue an AI check.
--   3. The background worker checks it (private.ai_jobs) and records the result.
--      Homework: if the subject is cleared for auto mode and the AI is sure, it is
--      "checked" and the parent sees it as "checked with AI help". Otherwise it waits in
--      the teacher's list, where the confident ones are approved with one tap.
--      Tests: always wait for the teacher. One tap approves every confident copy.
--   4. Parents see test marks only after the teacher publishes. AI output of a test
--      is never visible to parents (rule 1).
-- Every table has org_id and RLS. Writes that need checks go through functions.

-- AI settings per organisation ----------------------------------------------
create table public.ai_settings (
  org_id uuid primary key references public.organizations (id) on delete cascade,
  -- Monthly AI spend limit in paise (₹500 by default) and checks per student per day.
  monthly_cap_paise integer not null default 50000 check (monthly_cap_paise >= 0),
  student_daily_cap integer not null default 6 check (student_daily_cap >= 0),
  confidence_threshold numeric(3, 2) not null default 0.85 check (confidence_threshold between 0.5 and 1),
  completeness_threshold numeric(3, 2) not null default 0.80 check (completeness_threshold between 0 and 1),
  -- Subjects where homework may be marked checked without the teacher. Empty until the
  -- accuracy test (CLAUDE.md 9) passes and the founder confirms; app users cannot change it.
  auto_subject_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- Homework ------------------------------------------------------------------
create table public.homework_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  subject_id uuid not null references public.subjects (id),
  title text not null check (length(title) between 1 and 120),
  instructions text not null default '' check (length(instructions) <= 2000),
  due_at timestamptz not null,
  grace_minutes integer not null default 0 check (grace_minutes between 0 and 1440),
  -- [{ "no": "1", "question": "", "answer": "6", "marks": 1 }, ...]
  answer_key jsonb not null default '[]'::jsonb check (jsonb_typeof(answer_key) = 'array'),
  max_marks numeric(6, 1) not null default 0 check (max_marks >= 0),
  check_mode text not null default 'ai_auto' check (check_mode in ('ai_auto', 'teacher_only')),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.homework_assignments (group_id, due_at);

create table public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  assignment_id uuid not null references public.homework_assignments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  -- Copied from the assignment so access checks stay simple and fast.
  group_id uuid not null references public.groups (id) on delete cascade,
  status text not null default 'submitted'
    check (status in ('not_submitted', 'submitted', 'checking', 'checked', 'needs_teacher', 'excused', 'late')),
  submitted_at timestamptz,
  submitted_via text check (submitted_via in ('parent', 'scan', 'teacher')),
  submitted_by uuid references public.profiles (id),
  attempt_no integer not null default 1 check (attempt_no between 1 and 10),
  -- Who decided the final result: null while waiting, 'ai' for auto mode, 'teacher' otherwise.
  checked_by_kind text check (checked_by_kind in ('ai', 'teacher')),
  checked_by uuid references public.profiles (id),
  checked_at timestamptz,
  total numeric(6, 1),
  -- Why it is waiting for the teacher (low_confidence, unreadable, cap_reached, auto_off...).
  flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (assignment_id, student_id, attempt_no)
);
create index on public.homework_submissions (group_id, status);
create index on public.homework_submissions (student_id);

-- Tests ---------------------------------------------------------------------
create table public.tests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  subject_id uuid not null references public.subjects (id),
  title text not null check (length(title) between 1 and 120),
  held_on date not null,
  answer_key jsonb not null default '[]'::jsonb check (jsonb_typeof(answer_key) = 'array'),
  max_marks numeric(6, 1) not null default 0 check (max_marks >= 0),
  created_by uuid not null references public.profiles (id),
  published_at timestamptz,
  published_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
create index on public.tests (group_id, held_on);

create table public.test_copies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  test_id uuid not null references public.tests (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'checking', 'suggested', 'needs_teacher', 'approved', 'published')),
  flags text[] not null default '{}',
  total numeric(6, 1),
  approved_by uuid references public.profiles (id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (test_id, student_id)
);
create index on public.test_copies (test_id, status);

-- Photos of a copy (homework or test). The file lives in private storage; only its path is here.
create table public.copy_files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  submission_id uuid references public.homework_submissions (id) on delete cascade,
  test_copy_id uuid references public.test_copies (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[a-z0-9/_.-]+$'),
  page_no integer not null check (page_no between 1 and 10),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes integer not null check (bytes between 1 and 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  check ((submission_id is null) <> (test_copy_id is null))
);
create index on public.copy_files (submission_id);
create index on public.copy_files (test_copy_id);

-- AI results, kept apart from the teacher's decisions (rule 1) ----------------
create table public.ai_results (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  submission_id uuid references public.homework_submissions (id) on delete cascade,
  test_copy_id uuid references public.test_copies (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  -- The checked result (see src/lib/ai/schema.ts CheckResult): per question, total, flags, feedback.
  result jsonb not null,
  confidence numeric(4, 3) not null,
  completeness numeric(4, 3) not null,
  total numeric(6, 1) not null,
  model text not null,
  cost_paise numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  check ((submission_id is null) <> (test_copy_id is null))
);
create index on public.ai_results (submission_id);
create index on public.ai_results (test_copy_id);

-- The teacher's final marks and feedback (or the approved AI marks), per copy.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  submission_id uuid references public.homework_submissions (id) on delete cascade,
  test_copy_id uuid references public.test_copies (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  -- [{ "no": "1", "marks": 1, "max": 1 }, ...]
  marks jsonb not null check (jsonb_typeof(marks) = 'array'),
  total numeric(6, 1) not null,
  feedback text not null default '' check (length(feedback) <= 1000),
  -- 'ai' when the AI result was accepted as it was; 'teacher' when the teacher changed or set it.
  source text not null check (source in ('ai', 'teacher')),
  reviewed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  check ((submission_id is null) <> (test_copy_id is null))
);
create index on public.reviews (submission_id);
create index on public.reviews (test_copy_id);

-- One row per AI call: the cost report and the caps read this (CLAUDE.md 8).
create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  kind text not null check (kind in ('homework', 'test')),
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_paise numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);
create index on public.ai_usage (org_id, created_at);
create index on public.ai_usage (student_id, created_at);

-- The queue of AI checks. Only the server's background worker reads it.
create table private.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('homework', 'test')),
  target_id uuid not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  attempts integer not null default 0,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (kind, target_id)
);
create index on private.ai_jobs (status, run_after);

-- RLS -----------------------------------------------------------------------
alter table public.ai_settings          enable row level security;
alter table public.homework_assignments enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.tests                enable row level security;
alter table public.test_copies          enable row level security;
alter table public.copy_files           enable row level security;
alter table public.ai_results           enable row level security;
alter table public.reviews              enable row level security;
alter table public.ai_usage             enable row level security;
alter table private.ai_jobs             enable row level security;

-- Is this homework submission finished and shown to the family?
create or replace function public.submission_is_released(p_submission uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.homework_submissions s where s.id = p_submission and s.status = 'checked');
$$;

create or replace function public.test_copy_is_published(p_copy uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.test_copies c where c.id = p_copy and c.status = 'published');
$$;

create policy ai_settings_select on public.ai_settings for select to authenticated
  using (public.has_role(org_id, array['admin', 'teacher']));
create policy ai_settings_admin_update on public.ai_settings for update to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

create policy hw_select on public.homework_assignments for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or group_id in (select public.my_parent_group_ids())
  );
create policy hw_teacher_insert on public.homework_assignments for insert to authenticated
  with check (
    created_by = auth.uid()
    and (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()))
    and exists (select 1 from public.groups g where g.id = group_id and g.org_id = homework_assignments.org_id)
    and exists (select 1 from public.subjects s where s.id = subject_id and s.org_id = homework_assignments.org_id)
  );
create policy hw_teacher_update on public.homework_assignments for update to authenticated
  using (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()))
  with check (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()));
create policy hw_teacher_delete on public.homework_assignments for delete to authenticated
  using (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()));

create policy sub_select on public.homework_submissions for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or student_id in (select public.my_parent_student_ids())
  );

create policy tests_select on public.tests for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or (published_at is not null and group_id in (select public.my_parent_group_ids()))
  );
create policy tests_teacher_insert on public.tests for insert to authenticated
  with check (
    created_by = auth.uid()
    and (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()))
    and exists (select 1 from public.groups g where g.id = group_id and g.org_id = tests.org_id)
    and exists (select 1 from public.subjects s where s.id = subject_id and s.org_id = tests.org_id)
  );
-- A published test is not edited directly: reopen goes through a function (audited).
create policy tests_teacher_update on public.tests for update to authenticated
  using (published_at is null and (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids())))
  with check (published_at is null and (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids())));

create policy copies_select on public.test_copies for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or (status = 'published' and student_id in (select public.my_parent_student_ids()))
  );

create policy files_select on public.copy_files for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or (
      student_id in (select public.my_parent_student_ids())
      and (submission_id is not null or public.test_copy_is_published(test_copy_id))
    )
  );

-- Test AI output: teachers and admins only, never parents. Homework AI output: the family
-- sees it once the submission is checked (shown as "checked with AI help").
create policy ai_results_select on public.ai_results for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or (
      submission_id is not null
      and student_id in (select public.my_parent_student_ids())
      and public.submission_is_released(submission_id)
    )
  );

create policy reviews_select on public.reviews for select to authenticated
  using (
    public.is_org_admin(org_id)
    or group_id in (select public.my_teacher_group_ids())
    or (
      student_id in (select public.my_parent_student_ids())
      and (
        (submission_id is not null and public.submission_is_released(submission_id))
        or (test_copy_id is not null and public.test_copy_is_published(test_copy_id))
      )
    )
  );

create policy ai_usage_select on public.ai_usage for select to authenticated
  using (public.is_org_admin(org_id) or public.is_platform_admin());

-- private.ai_jobs: RLS on and no policies; only the worker's system connection uses it.

-- Grants --------------------------------------------------------------------
grant select on public.ai_settings, public.homework_assignments, public.homework_submissions, public.tests,
  public.test_copies, public.copy_files, public.ai_results, public.reviews, public.ai_usage to authenticated;
grant update (monthly_cap_paise, student_daily_cap, confidence_threshold, completeness_threshold, updated_at)
  on public.ai_settings to authenticated;
grant insert (org_id, group_id, subject_id, title, instructions, due_at, grace_minutes, answer_key, max_marks, check_mode, created_by)
  on public.homework_assignments to authenticated;
grant update (title, instructions, due_at, grace_minutes, answer_key, max_marks, check_mode)
  on public.homework_assignments to authenticated;
grant delete on public.homework_assignments to authenticated;
grant insert (org_id, group_id, subject_id, title, held_on, answer_key, max_marks, created_by)
  on public.tests to authenticated;
grant update (title, held_on, answer_key, max_marks) on public.tests to authenticated;

-- Every organisation gets AI settings with safe defaults.
create or replace function private.add_ai_settings()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_settings (org_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger add_ai_settings after insert on public.organizations
  for each row execute function private.add_ai_settings();
insert into public.ai_settings (org_id) select id from public.organizations on conflict do nothing;

-- Answer keys: checked once here so the worker can trust them. ---------------
create or replace function private.valid_answer_key(p_key jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_key) = 'array'
    and jsonb_array_length(p_key) between 1 and 40
    and not exists (
      select 1 from jsonb_array_elements(p_key) k
      where jsonb_typeof(k) <> 'object'
        or coalesce(length(k ->> 'no'), 0) not between 1 and 8
        or coalesce(length(k ->> 'answer'), 0) not between 1 and 500
        or jsonb_typeof(k -> 'marks') <> 'number'
        or (k ->> 'marks')::numeric <= 0 or (k ->> 'marks')::numeric > 100
    )
    and (select count(distinct lower(trim(k ->> 'no'))) from jsonb_array_elements(p_key) k) = jsonb_array_length(p_key);
$$;

create or replace function private.key_total(p_key jsonb)
returns numeric language sql immutable set search_path = '' as $$
  select coalesce(sum((k ->> 'marks')::numeric), 0) from jsonb_array_elements(p_key) k;
$$;

create or replace function private.check_answer_key()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_array_length(new.answer_key) > 0 then
    if not private.valid_answer_key(new.answer_key) then
      raise exception 'invalid_answer_key' using errcode = '22023';
    end if;
    new.max_marks := private.key_total(new.answer_key);
  end if;
  return new;
end;
$$;
create trigger check_answer_key before insert or update of answer_key on public.homework_assignments
  for each row execute function private.check_answer_key();
create trigger check_answer_key before insert or update of answer_key on public.tests
  for each row execute function private.check_answer_key();

-- Who may hand in work for a student: an approved parent, a teacher of the group, an admin.
create or replace function private.can_submit_for(p_student uuid, p_group uuid, p_org uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when p_student in (select public.my_parent_student_ids()) then 'parent'
    when public.is_org_admin(p_org) then 'scan'
    when p_group in (select public.my_teacher_group_ids()) then 'teacher'
  end;
$$;

-- Step 2a: start a homework submission. Returns its id; the server then stores the photos.
create or replace function public.start_submission(p_assignment uuid, p_student uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a public.homework_assignments;
  v_via text;
  v_attempt integer;
  v_id uuid;
begin
  select * into a from public.homework_assignments where id = p_assignment;
  if a.id is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  v_via := private.can_submit_for(p_student, a.group_id, a.org_id);
  if v_via is null or not exists (
    select 1 from public.enrollments e where e.student_id = p_student and e.group_id = a.group_id
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select coalesce(max(attempt_no), 0) + 1 into v_attempt
  from public.homework_submissions where assignment_id = a.id and student_id = p_student;
  if v_attempt > 10 then
    raise exception 'too_many_attempts' using errcode = '22023';
  end if;
  insert into public.homework_submissions (org_id, assignment_id, student_id, group_id, status, submitted_at, submitted_via, submitted_by, attempt_no)
  values (a.org_id, a.id, p_student, a.group_id, 'submitted', now(), v_via, auth.uid(), v_attempt)
  returning id into v_id;
  return v_id;
end;
$$;

-- Step 2a for tests: the teacher (or scan corner) adds a student's copy. Re-adding replaces the pages.
create or replace function public.add_test_copy(p_test uuid, p_student uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_id uuid;
begin
  select * into t from public.tests where id = p_test;
  if t.id is null or t.published_at is not null
    or not (public.is_org_admin(t.org_id) or t.group_id in (select public.my_teacher_group_ids()))
    or not exists (select 1 from public.enrollments e where e.student_id = p_student and e.group_id = t.group_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into public.test_copies (org_id, test_id, student_id, group_id, status)
  values (t.org_id, t.id, p_student, t.group_id, 'uploaded')
  on conflict (test_id, student_id) do update set status = 'uploaded', flags = '{}', total = null, approved_by = null, approved_at = null
  returning id into v_id;
  delete from public.copy_files where test_copy_id = v_id;
  delete from public.ai_results where test_copy_id = v_id;
  delete from public.reviews where test_copy_id = v_id;
  return v_id;
end;
$$;

-- Step 2b: record the stored photos and queue the AI check (or send to the teacher).
-- p_files: [{ "path": "...", "page": 1, "mime": "image/jpeg", "bytes": 1234, "sha256": "..." }]
create or replace function public.add_copy_files(p_submission uuid, p_test_copy uuid, p_files jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_group uuid;
  v_student uuid;
  v_mode text;
  v_kind text;
  f jsonb;
begin
  if (p_submission is null) = (p_test_copy is null) or jsonb_typeof(p_files) <> 'array'
    or jsonb_array_length(p_files) not between 1 and 10 then
    raise exception 'invalid_files' using errcode = '22023';
  end if;
  if p_submission is not null then
    select s.org_id, s.group_id, s.student_id, a.check_mode into v_org, v_group, v_student, v_mode
    from public.homework_submissions s join public.homework_assignments a on a.id = s.assignment_id
    where s.id = p_submission and s.status = 'submitted' and s.submitted_by = auth.uid();
    v_kind := 'homework';
  else
    select c.org_id, c.group_id, c.student_id into v_org, v_group, v_student
    from public.test_copies c where c.id = p_test_copy and c.status = 'uploaded'
      and (public.is_org_admin(c.org_id) or c.group_id in (select public.my_teacher_group_ids()));
    v_kind := 'test';
  end if;
  if v_org is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  for f in select * from jsonb_array_elements(p_files) loop
    -- Paths are made by our server under the organisation's folder; anything else is refused.
    if (f ->> 'path') not like v_org::text || '/%' then
      raise exception 'invalid_files' using errcode = '22023';
    end if;
    insert into public.copy_files (org_id, submission_id, test_copy_id, student_id, group_id, storage_path, page_no, mime, bytes, sha256)
    values (v_org, p_submission, p_test_copy, v_student, v_group, f ->> 'path', (f ->> 'page')::int, f ->> 'mime', (f ->> 'bytes')::int, f ->> 'sha256');
  end loop;

  if v_kind = 'homework' and v_mode = 'teacher_only' then
    update public.homework_submissions set status = 'needs_teacher', flags = array['teacher_only'] where id = p_submission;
    return 'needs_teacher';
  end if;
  if v_kind = 'homework' then
    update public.homework_submissions set status = 'checking' where id = p_submission;
  else
    update public.test_copies set status = 'checking' where id = p_test_copy;
  end if;
  insert into private.ai_jobs (org_id, kind, target_id) values (v_org, v_kind, coalesce(p_submission, p_test_copy))
  on conflict (kind, target_id) do update set status = 'queued', attempts = 0, run_after = now(), locked_at = null, last_error = null;
  return 'checking';
end;
$$;

-- Teacher decisions ----------------------------------------------------------
-- Approve homework as the AI checked it (one tap for many), or with the teacher's own marks.
-- p_marks null = accept the AI marks. Overrides are audited (reviews.source = 'teacher').
create or replace function public.review_homework(p_submission uuid, p_marks jsonb, p_feedback text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s public.homework_submissions;
  r public.ai_results;
  v_marks jsonb;
  v_total numeric;
  v_source text := 'teacher';
begin
  select * into s from public.homework_submissions where id = p_submission;
  if s.id is null or not (public.is_org_admin(s.org_id) or s.group_id in (select public.my_teacher_group_ids())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if s.status not in ('needs_teacher', 'checked') then
    raise exception 'not_ready' using errcode = '22023';
  end if;
  select * into r from public.ai_results where submission_id = s.id order by created_at desc limit 1;
  if p_marks is null then
    if r.id is null or (r.result -> 'flags') ? 'invalid_output' then
      raise exception 'marks_needed' using errcode = '22023';
    end if;
    select jsonb_agg(jsonb_build_object('no', q ->> 'no', 'marks', (q ->> 'marks')::numeric, 'max', (q ->> 'max')::numeric))
      into v_marks from jsonb_array_elements(r.result -> 'questions') q;
    v_source := 'ai';
  else
    v_marks := p_marks;
  end if;
  v_total := private.checked_total(v_marks);
  insert into public.reviews (org_id, submission_id, group_id, student_id, marks, total, feedback, source, reviewed_by)
  values (s.org_id, s.id, s.group_id, s.student_id, v_marks, v_total,
          coalesce(nullif(trim(p_feedback), ''), r.result ->> 'feedback', ''), v_source, auth.uid());
  update public.homework_submissions
     set status = 'checked', checked_by_kind = 'teacher', checked_by = auth.uid(), checked_at = now(), total = v_total
   where id = s.id;
end;
$$;

-- Marks must be a list of { no, marks, max } with 0 <= marks <= max; returns the total.
create or replace function private.checked_total(p_marks jsonb)
returns numeric language plpgsql immutable set search_path = '' as $$
declare
  m jsonb;
  v_total numeric := 0;
begin
  if jsonb_typeof(p_marks) <> 'array' or jsonb_array_length(p_marks) = 0 then
    raise exception 'invalid_marks' using errcode = '22023';
  end if;
  for m in select * from jsonb_array_elements(p_marks) loop
    if jsonb_typeof(m -> 'marks') <> 'number' or jsonb_typeof(m -> 'max') <> 'number'
      or (m ->> 'marks')::numeric < 0 or (m ->> 'marks')::numeric > (m ->> 'max')::numeric then
      raise exception 'invalid_marks' using errcode = '22023';
    end if;
    v_total := v_total + (m ->> 'marks')::numeric;
  end loop;
  return v_total;
end;
$$;

-- Tests: approve copies. p_marks null = accept the AI's suggested marks (only for copies
-- the AI was sure about); with p_marks, exactly one copy and the teacher's own marks.
create or replace function public.approve_test_copies(p_copies uuid[], p_marks jsonb, p_feedback text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  c public.test_copies;
  r public.ai_results;
  v_marks jsonb;
  v_total numeric;
  v_done integer := 0;
begin
  if p_marks is not null and coalesce(array_length(p_copies, 1), 0) <> 1 then
    raise exception 'one_copy_with_marks' using errcode = '22023';
  end if;
  for c in select * from public.test_copies where id = any (p_copies) loop
    if not (public.is_org_admin(c.org_id) or c.group_id in (select public.my_teacher_group_ids())) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    if c.status not in ('suggested', 'needs_teacher', 'approved') then
      raise exception 'not_ready' using errcode = '22023';
    end if;
    select * into r from public.ai_results where test_copy_id = c.id order by created_at desc limit 1;
    if p_marks is null then
      -- Bulk approval only for copies the AI was sure about; the rest need the teacher's eye.
      if c.status <> 'suggested' or r.id is null then
        continue;
      end if;
      select jsonb_agg(jsonb_build_object('no', q ->> 'no', 'marks', (q ->> 'marks')::numeric, 'max', (q ->> 'max')::numeric))
        into v_marks from jsonb_array_elements(r.result -> 'questions') q;
    else
      v_marks := p_marks;
    end if;
    v_total := private.checked_total(v_marks);
    delete from public.reviews where test_copy_id = c.id;
    insert into public.reviews (org_id, test_copy_id, group_id, student_id, marks, total, feedback, source, reviewed_by)
    values (c.org_id, c.id, c.group_id, c.student_id, v_marks, v_total,
            coalesce(nullif(trim(p_feedback), ''), r.result ->> 'feedback', ''),
            case when p_marks is null then 'ai' else 'teacher' end, auth.uid());
    update public.test_copies set status = 'approved', total = v_total, approved_by = auth.uid(), approved_at = now() where id = c.id;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

-- Publish a test: only approved copies become visible to their families.
create or replace function public.publish_test(p_test uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_n integer;
begin
  select * into t from public.tests where id = p_test;
  if t.id is null or not (public.is_org_admin(t.org_id) or t.group_id in (select public.my_teacher_group_ids())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.test_copies set status = 'published' where test_id = t.id and status = 'approved';
  get diagnostics v_n = row_count;
  update public.tests set published_at = coalesce(published_at, now()), published_by = coalesce(published_by, auth.uid()) where id = t.id;
  return v_n;
end;
$$;

-- Reopen one published copy for correction (audited); the family stops seeing it until approved again.
create or replace function public.reopen_test_copy(p_copy uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.test_copies;
begin
  select * into c from public.test_copies where id = p_copy;
  if c.id is null or not (public.is_org_admin(c.org_id) or c.group_id in (select public.my_teacher_group_ids())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.test_copies set status = 'needs_teacher', flags = array_append(flags, 'reopened') where id = c.id;
end;
$$;

-- Excuse a homework (sick, leave): no "not done" alert for it.
create or replace function public.excuse_homework(p_assignment uuid, p_student uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.homework_assignments;
begin
  select * into a from public.homework_assignments where id = p_assignment;
  if a.id is null or not (public.is_org_admin(a.org_id) or a.group_id in (select public.my_teacher_group_ids())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into public.homework_submissions (org_id, assignment_id, student_id, group_id, status, attempt_no)
  select a.org_id, a.id, p_student, a.group_id, 'excused',
         coalesce((select max(attempt_no) from public.homework_submissions where assignment_id = a.id and student_id = p_student), 0) + 1
  where exists (select 1 from public.enrollments e where e.student_id = p_student and e.group_id = a.group_id);
end;
$$;

-- Audit ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'ai_settings', 'homework_assignments', 'homework_submissions', 'tests', 'test_copies', 'reviews']
  loop
    execute format(
      'create trigger audit_%1$s after insert or update or delete on public.%1$I
         for each row execute function private.audit_row()', t);
  end loop;
end;
$$;

revoke all on function public.submission_is_released(uuid), public.test_copy_is_published(uuid),
  public.start_submission(uuid, uuid), public.add_test_copy(uuid, uuid), public.add_copy_files(uuid, uuid, jsonb),
  public.review_homework(uuid, jsonb, text), public.approve_test_copies(uuid[], jsonb, text),
  public.publish_test(uuid), public.reopen_test_copy(uuid), public.excuse_homework(uuid, uuid)
  from public, anon;
grant execute on function public.submission_is_released(uuid), public.test_copy_is_published(uuid),
  public.start_submission(uuid, uuid), public.add_test_copy(uuid, uuid), public.add_copy_files(uuid, uuid, jsonb),
  public.review_homework(uuid, jsonb, text), public.approve_test_copies(uuid[], jsonb, text),
  public.publish_test(uuid), public.reopen_test_copy(uuid), public.excuse_homework(uuid, uuid)
  to authenticated;
