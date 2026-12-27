-- Preserve the original AI suggestions, but quarantine legacy unreviewed results.
update public.homework_submissions s set status='needs_teacher', total=null,
 checked_by_kind=null, checked_by=null, checked_at=null, flags=array['auto_off']
where status='checked' and (checked_by_kind is distinct from 'teacher' or checked_by is null
 or not exists (select 1 from public.reviews r where r.submission_id=s.id and r.reviewed_by=s.checked_by));
update public.test_copies c set status='needs_teacher', total=null, approved_by=null,
 approved_at=null, flags=array['reopened']
where status in ('approved','published') and (approved_by is null or approved_at is null
 or not exists (select 1 from public.reviews r where r.test_copy_id=c.id and r.reviewed_by=c.approved_by));
alter table public.homework_submissions add constraint teacher_checked
 check (status <> 'checked' or (checked_by_kind is not distinct from 'teacher' and checked_by is not null and checked_at is not null));
alter table public.test_copies add constraint teacher_approved
 check (status not in ('approved','published') or (approved_by is not null and approved_at is not null));

drop policy ai_results_select on public.ai_results;
create policy ai_results_select on public.ai_results for select to authenticated
 using (public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids()));
drop policy reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to authenticated using (
 public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids())
 or (reviewed_by is not null and student_id in (select public.my_parent_student_ids())
     and (public.submission_is_released(submission_id) or public.test_copy_is_published(test_copy_id))));

-- Check the question set and maxima against the database key, never against the posted maxima alone.
create function private.validate_review() returns trigger language plpgsql security definer set search_path='' as $$
declare k jsonb;
begin
 if new.reviewed_by is null or (auth.uid() is not null and new.reviewed_by <> auth.uid()) then
   raise exception 'not_allowed' using errcode='42501';
 end if;
 if new.submission_id is not null then
   select a.answer_key into k from public.homework_submissions s join public.homework_assignments a on s.assignment_id=a.id
   where s.id=new.submission_id and s.org_id=new.org_id and s.student_id=new.student_id and s.group_id=new.group_id;
 else
   select t.answer_key into k from public.test_copies c join public.tests t on c.test_id=t.id
   where c.id=new.test_copy_id and c.org_id=new.org_id and c.student_id=new.student_id and c.group_id=new.group_id;
 end if;
 if k is null or jsonb_array_length(k) is distinct from jsonb_array_length(new.marks)
   or exists (select 1 from jsonb_array_elements(k) q where
     (select count(*) from jsonb_array_elements(new.marks) m where m->>'no'=q->>'no'
       and m->'max'=q->'marks' and jsonb_typeof(m->'marks')='number'
       and (m->>'marks')::numeric between 0 and (q->>'marks')::numeric) <> 1)
   or new.total is distinct from private.checked_total(new.marks) then
   raise exception 'invalid_marks' using errcode='22023';
 end if;
 return new;
end $$;
revoke all on function private.validate_review() from public, anon, authenticated;
create trigger validate_review before insert or update on public.reviews
 for each row execute function private.validate_review();

create or replace function public.review_homework(p_submission uuid, p_marks jsonb, p_feedback text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s public.homework_submissions;
  r public.ai_results;
  v_marks jsonb;
  v_total numeric;
  v_source text := 'teacher';
begin
  select * into s from public.homework_submissions where id = p_submission for update;
  if s.id is null or not (public.has_role(s.org_id, array['teacher']) and s.group_id in (select public.my_teacher_group_ids())) then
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
  for c in select * from public.test_copies where id = any (p_copies) order by id for update loop
    if not (public.has_role(c.org_id, array['teacher']) and c.group_id in (select public.my_teacher_group_ids())) then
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

create or replace function public.publish_test(p_test uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  t public.tests;
  v_n integer;
begin
  select * into t from public.tests where id = p_test for update;
  if t.id is null or not (public.has_role(t.org_id, array['teacher']) and t.group_id in (select public.my_teacher_group_ids())) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.test_copies set status = 'published' where test_id = t.id and status = 'approved';
  get diagnostics v_n = row_count;
  update public.tests set published_at = coalesce(published_at, now()), published_by = coalesce(published_by, auth.uid()) where id = t.id;
  return v_n;
end;
$$;
