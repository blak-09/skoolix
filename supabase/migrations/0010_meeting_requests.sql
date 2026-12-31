create table public.meeting_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  group_id uuid not null,
  student_id uuid not null,
  parent_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  requested_day date not null,
  note text not null check (length(trim(note)) between 1 and 240),
  decision text not null default 'pending' check (decision in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  foreign key(group_id,org_id) references public.groups(id,org_id) on delete cascade,
  foreign key(student_id,org_id) references public.students(id,org_id) on delete cascade
);
create unique index meeting_one_pending on public.meeting_requests(parent_id,student_id,group_id,teacher_id)
  where decision='pending';
create index meeting_teacher on public.meeting_requests(teacher_id,org_id,created_at desc);
create index meeting_parent on public.meeting_requests(parent_id,org_id,created_at desc);
alter table public.meeting_requests enable row level security;
revoke all on public.meeting_requests from public,anon,authenticated;
grant select, insert(org_id,group_id,student_id,teacher_id,requested_day,note), update(decision)
  on public.meeting_requests to authenticated;

-- Recheck the current roster and family link on every read and write.
create policy meeting_current on public.meeting_requests as restrictive for all to authenticated using (
  exists(select 1 from public.enrollments e
    join public.groups g on g.id=e.group_id and g.academic_year_id=e.academic_year_id
    join public.academic_years y on y.id=e.academic_year_id and y.is_current
    join public.students s on s.id=e.student_id and s.status='active'
    join public.parent_links l on l.student_id=e.student_id and l.status='approved'
    where e.group_id=meeting_requests.group_id and e.student_id=meeting_requests.student_id
      and e.org_id=meeting_requests.org_id and g.class_teacher_id=meeting_requests.teacher_id
      and l.parent_id=meeting_requests.parent_id)
);
create policy meeting_read on public.meeting_requests for select to authenticated using (
  (parent_id=auth.uid() and student_id in (select public.my_parent_student_ids()))
  or (teacher_id=auth.uid() and group_id in (select public.my_class_teacher_group_ids()))
);
create policy meeting_request on public.meeting_requests for insert to authenticated with check (
  parent_id=auth.uid() and student_id in (select public.my_parent_student_ids())
  and requested_day between (now() at time zone 'Asia/Kolkata')::date and (now() at time zone 'Asia/Kolkata')::date+90
);
create policy meeting_decision on public.meeting_requests for update to authenticated using (
  decision='pending' and teacher_id=auth.uid() and group_id in (select public.my_class_teacher_group_ids())
) with check (
  teacher_id=auth.uid() and group_id in (select public.my_class_teacher_group_ids())
  and decision in ('accepted','declined')
);
