-- Explicit grants also cover Supabase projects with permissive default table privileges.
revoke all on public.ai_settings, public.homework_assignments, public.homework_submissions, public.tests,
 public.test_copies, public.copy_files, public.ai_results, public.reviews, public.ai_usage from public,anon,authenticated;
grant select on public.ai_settings, public.homework_submissions, public.test_copies, public.copy_files,
 public.ai_results, public.reviews, public.ai_usage to authenticated;
grant select (id,org_id,group_id,subject_id,title,instructions,due_at,grace_minutes,max_marks,check_mode,created_by,created_at)
 on public.homework_assignments to authenticated;
grant select (id,org_id,group_id,subject_id,title,held_on,max_marks,created_by,published_at,published_by,created_at)
 on public.tests to authenticated;
grant update (monthly_cap_paise,student_daily_cap,confidence_threshold,completeness_threshold,updated_at)
 on public.ai_settings to authenticated;
grant insert (org_id,group_id,subject_id,title,instructions,due_at,grace_minutes,answer_key,max_marks,check_mode,created_by)
 on public.homework_assignments to authenticated;
grant insert (org_id,group_id,subject_id,title,held_on,answer_key,max_marks,created_by) on public.tests to authenticated;
grant update (title,instructions,due_at,grace_minutes) on public.homework_assignments to authenticated;
grant update (title,held_on) on public.tests to authenticated;

-- Parents need assignment metadata, never the answer key.
create function public.teacher_key(p_kind text,p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select a.answer_key from public.homework_assignments a
 where p_kind='homework' and a.id=p_id and public.has_role(a.org_id,array['teacher'])
 and a.group_id in (select public.my_teacher_group_ids())
 union all
 select t.answer_key from public.tests t
 where p_kind='test' and t.id=p_id and public.has_role(t.org_id,array['teacher'])
 and t.group_id in (select public.my_teacher_group_ids())
$$;
revoke all on function public.teacher_key(text,uuid) from public,anon;
grant execute on function public.teacher_key(text,uuid) to authenticated;
