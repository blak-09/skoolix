-- DEMO AND TEST DATA ONLY. Never run on production.
-- Two organisations, A (a school) and B (a coaching centre), so tests can prove
-- that A never sees B. All names are made up. Emails use the reserved .test domain.

-- Logins ------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000f001', 'founder@skoolix.test'),
  ('00000000-0000-4000-8000-00000000a001', 'principal@sunrise.test'),
  ('00000000-0000-4000-8000-00000000a002', 'meena@sunrise.test'),
  ('00000000-0000-4000-8000-00000000a003', 'ravi@sunrise.test'),
  ('00000000-0000-4000-8000-00000000a101', 'asha@parents.test'),
  ('00000000-0000-4000-8000-00000000a102', 'vikram@parents.test'),
  ('00000000-0000-4000-8000-00000000b001', 'owner@brightfuture.test'),
  ('00000000-0000-4000-8000-00000000b002', 'sunil@brightfuture.test'),
  ('00000000-0000-4000-8000-00000000b101', 'neha@parents.test');

insert into public.profiles (id, email, full_name, is_platform_admin) values
  ('00000000-0000-4000-8000-00000000f001', 'founder@skoolix.test',    'Skoolix Founder', true),
  ('00000000-0000-4000-8000-00000000a001', 'principal@sunrise.test',  'Principal Sharma', false),
  ('00000000-0000-4000-8000-00000000a002', 'meena@sunrise.test',      'Meena Verma', false),
  ('00000000-0000-4000-8000-00000000a003', 'ravi@sunrise.test',       'Ravi Kumar', false),
  ('00000000-0000-4000-8000-00000000a101', 'asha@parents.test',       'Asha Gupta', false),
  ('00000000-0000-4000-8000-00000000a102', 'vikram@parents.test',     'Vikram Gupta', false),
  ('00000000-0000-4000-8000-00000000b001', 'owner@brightfuture.test', 'Owner Bansal', false),
  ('00000000-0000-4000-8000-00000000b002', 'sunil@brightfuture.test', 'Sunil Rao', false),
  ('00000000-0000-4000-8000-00000000b101', 'neha@parents.test',       'Neha Jain', false);

-- Organisations -------------------------------------------------------------
insert into public.organizations (id, type, name, join_code, primary_color, setup_completed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'school',   'Sunrise Public School',  'SUNRSE', '#15707A', now()),
  ('b0000000-0000-4000-8000-000000000001', 'coaching', 'Bright Future Coaching', 'BRIGHT', '#7A3E9D', now());

insert into public.academic_years (id, org_id, label, starts_on, ends_on, is_current) values
  ('a0000000-0000-4000-8000-0000000000e1', 'a0000000-0000-4000-8000-000000000001', '2026-27', '2026-04-01', '2027-03-31', true),
  ('b0000000-0000-4000-8000-0000000000e1', 'b0000000-0000-4000-8000-000000000001', '2026-27', '2026-04-01', '2027-03-31', true);

insert into public.memberships (org_id, user_id, role) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a001', 'admin'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a002', 'teacher'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a003', 'teacher'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a101', 'parent'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a102', 'parent'),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b001', 'admin'),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b002', 'teacher'),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b101', 'parent');

insert into public.subjects (id, org_id, name) values
  ('a0000000-0000-4000-8000-0000000000d1', 'a0000000-0000-4000-8000-000000000001', 'Mathematics'),
  ('a0000000-0000-4000-8000-0000000000d2', 'a0000000-0000-4000-8000-000000000001', 'Science'),
  ('a0000000-0000-4000-8000-0000000000d3', 'a0000000-0000-4000-8000-000000000001', 'English'),
  ('b0000000-0000-4000-8000-0000000000d1', 'b0000000-0000-4000-8000-000000000001', 'Mathematics');

-- Groups: sections for the school, a batch for the coaching centre ----------
insert into public.groups (id, org_id, academic_year_id, kind, name, class_level, class_teacher_id) values
  ('a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000e1', 'section', '8 B', 8, '00000000-0000-4000-8000-00000000a002'),
  ('a0000000-0000-4000-8000-0000000000c2', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000e1', 'section', '7 A', 7, null),
  ('b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000e1', 'batch', 'Class 10 Maths Evening', 10, '00000000-0000-4000-8000-00000000b002');

insert into public.teacher_assignments (org_id, teacher_id, group_id, subject_id) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a002', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000d1'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a003', 'a0000000-0000-4000-8000-0000000000c2', 'a0000000-0000-4000-8000-0000000000d2'),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b002', 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000d1');

-- Students -----------------------------------------------------------------
insert into public.students (id, org_id, admission_no, full_name, roll_no) values
  ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000001', 'S-1001', 'Aarav Gupta', '1'),
  ('a0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-000000000001', 'S-1002', 'Diya Singh', '2'),
  ('a0000000-0000-4000-8000-0000000000a3', 'a0000000-0000-4000-8000-000000000001', 'S-0901', 'Kabir Khan', '1'),
  ('b0000000-0000-4000-8000-0000000000a1', 'b0000000-0000-4000-8000-000000000001', 'B-201', 'Rohan Mehta', '1');

insert into public.enrollments (org_id, student_id, group_id, academic_year_id) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000e1'),
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000e1'),
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000a3', 'a0000000-0000-4000-8000-0000000000c2', 'a0000000-0000-4000-8000-0000000000e1'),
  ('b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000a1', 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000e1');

-- Consents and parent links ---------------------------------------------------
insert into public.consents (org_id, user_id, scope, notice_version, action) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a101', 'privacy_notice', '2026-12-draft-1', 'accepted'),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a102', 'privacy_notice', '2026-12-draft-1', 'accepted'),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b101', 'privacy_notice', '2026-12-draft-1', 'accepted');

-- Asha (mother) is approved for Aarav. Vikram (father) is still pending.
insert into public.parent_links (org_id, parent_id, student_id, relationship, status, decided_by, decided_at) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a101', 'a0000000-0000-4000-8000-0000000000a1', 'mother', 'approved', '00000000-0000-4000-8000-00000000a002', now()),
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000a102', 'a0000000-0000-4000-8000-0000000000a1', 'father', 'pending', null, null),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000b101', 'b0000000-0000-4000-8000-0000000000a1', 'mother', 'approved', '00000000-0000-4000-8000-00000000b001', now());

-- Homework and tests (0005_checking.sql) ---------------------------------------
-- Every table gets rows in both organisations, so isolation tests prove "blocked", not "empty".
insert into public.homework_assignments (id, org_id, group_id, subject_id, title, due_at, answer_key, check_mode, created_by) values
  ('a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000d1',
   'HCF and LCM practice', now() + interval '1 day',
   '[{"no":"1","answer":"6","marks":1},{"no":"2","answer":"72","marks":1}]', 'ai_auto', '00000000-0000-4000-8000-00000000a002'),
  ('b0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000d1',
   'Real numbers worksheet', now() + interval '1 day',
   '[{"no":"1","answer":"24","marks":2}]', 'ai_auto', '00000000-0000-4000-8000-00000000b002');

insert into public.homework_submissions (id, org_id, assignment_id, student_id, group_id, status, submitted_at, submitted_via, submitted_by, checked_by_kind, checked_by, checked_at, total) values
  ('a0000000-0000-4000-8000-000000000201', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-0000000000a1',
   'a0000000-0000-4000-8000-0000000000c1', 'checked', now(), 'parent', '00000000-0000-4000-8000-00000000a101', 'teacher', '00000000-0000-4000-8000-00000000a002', now(), 2),
  ('a0000000-0000-4000-8000-000000000202', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-0000000000a2',
   'a0000000-0000-4000-8000-0000000000c1', 'needs_teacher', now(), 'scan', '00000000-0000-4000-8000-00000000a001', null, null, null, null),
  ('b0000000-0000-4000-8000-000000000201', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000101', 'b0000000-0000-4000-8000-0000000000a1',
   'b0000000-0000-4000-8000-0000000000c1', 'checked', now(), 'parent', '00000000-0000-4000-8000-00000000b101', 'teacher', '00000000-0000-4000-8000-00000000b002', now(), 2);

insert into public.tests (id, org_id, group_id, subject_id, title, held_on, answer_key, created_by, published_at, published_by) values
  ('a0000000-0000-4000-8000-000000000301', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000d1',
   'Unit test 1', current_date, '[{"no":"1","answer":"720","marks":2},{"no":"2","answer":"24","marks":2}]', '00000000-0000-4000-8000-00000000a002', null, null),
  ('b0000000-0000-4000-8000-000000000301', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000d1',
   'Weekly test', current_date, '[{"no":"1","answer":"5","marks":5}]', '00000000-0000-4000-8000-00000000b002', now(), '00000000-0000-4000-8000-00000000b002');

insert into public.test_copies (id, org_id, test_id, student_id, group_id, status, total, approved_by, approved_at) values
  ('a0000000-0000-4000-8000-000000000401', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000301', 'a0000000-0000-4000-8000-0000000000a1',
   'a0000000-0000-4000-8000-0000000000c1', 'suggested', null, null, null),
  ('b0000000-0000-4000-8000-000000000401', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000301', 'b0000000-0000-4000-8000-0000000000a1',
   'b0000000-0000-4000-8000-0000000000c1', 'published', 5, '00000000-0000-4000-8000-00000000b002', now());

insert into public.copy_files (org_id, submission_id, test_copy_id, student_id, group_id, storage_path, page_no, mime, bytes, sha256) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000201', null, 'a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000c1',
   'a0000000-0000-4000-8000-000000000001/hw/seed-a-1.jpg', 1, 'image/jpeg', 1000, repeat('a', 64)),
  ('a0000000-0000-4000-8000-000000000001', null, 'a0000000-0000-4000-8000-000000000401', 'a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000c1',
   'a0000000-0000-4000-8000-000000000001/test/seed-a-1.jpg', 1, 'image/jpeg', 1000, repeat('b', 64)),
  ('b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000201', null, 'b0000000-0000-4000-8000-0000000000a1', 'b0000000-0000-4000-8000-0000000000c1',
   'b0000000-0000-4000-8000-000000000001/hw/seed-b-1.jpg', 1, 'image/jpeg', 1000, repeat('c', 64));

insert into public.ai_results (org_id, submission_id, test_copy_id, group_id, student_id, result, confidence, completeness, total, model, cost_paise) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000201', null, 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000a1',
   '{"kind":"homework","status":"checked","flags":[],"questions":[{"no":"1","studentWrote":"6","verdict":"right","marks":1,"max":1,"reason":"Matches the key.","confidence":0.95},{"no":"2","studentWrote":"72","verdict":"right","marks":1,"max":1,"reason":"Matches the key.","confidence":0.95}],"total":2,"max":2,"confidence":0.95,"completeness":1,"feedback":"Well done.","model":"seed","costPaise":0}', 0.95, 1, 2, 'seed', 0),
  ('a0000000-0000-4000-8000-000000000001', null, 'a0000000-0000-4000-8000-000000000401', 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000a1',
   '{"kind":"test","status":"suggested","flags":[],"questions":[{"no":"1","studentWrote":"720","verdict":"right","marks":2,"max":2,"reason":"Matches the key.","confidence":0.92},{"no":"2","studentWrote":"12","verdict":"partly","marks":1,"max":2,"reason":"Method right, answer wrong.","confidence":0.92}],"total":3,"max":4,"confidence":0.92,"completeness":1,"feedback":"Check Q2.","model":"seed","costPaise":0}', 0.92, 1, 3, 'seed', 0),
  ('b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000201', null, 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000a1',
   '{"kind":"homework","status":"checked","flags":[],"questions":[{"no":"1","studentWrote":"x = 4","verdict":"right","marks":2,"max":2,"reason":"Matches the key.","confidence":0.9}],"total":2,"max":2,"confidence":0.9,"completeness":1,"feedback":"Good.","model":"seed","costPaise":0}', 0.9, 1, 2, 'seed', 0);

insert into public.reviews (org_id, submission_id, test_copy_id, group_id, student_id, marks, total, feedback, source, reviewed_by) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000201', null, 'a0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000a1',
   '[{"no":"1","marks":1,"max":1},{"no":"2","marks":1,"max":1}]', 2, 'Well done.', 'ai', '00000000-0000-4000-8000-00000000a002'),
  ('b0000000-0000-4000-8000-000000000001', null, 'b0000000-0000-4000-8000-000000000401', 'b0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000a1',
   '[{"no":"1","marks":5,"max":5}]', 5, 'Good.', 'teacher', '00000000-0000-4000-8000-00000000b002');

insert into public.ai_usage (org_id, student_id, kind, model, input_tokens, output_tokens, cost_paise) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-0000000000a1', 'homework', 'seed', 1500, 500, 15),
  ('b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-0000000000a1', 'homework', 'seed', 1500, 500, 15);
