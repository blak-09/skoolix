-- Each entry is explicitly submitted by an assigned teacher.
create table public.class_records (
 id uuid primary key default gen_random_uuid(),
 org_id uuid not null references public.organizations(id) on delete cascade,
 group_id uuid not null, student_id uuid not null,
 day date not null,
 kind text not null check(kind in ('attendance','remark','meeting','sports')),
 status text not null check(status in ('present','absent','late','leave','posted')),
 note text not null default '' check(length(note)<=500),
 teacher_id uuid not null default auth.uid() references public.profiles(id),
 updated_at timestamptz not null default now(),
 foreign key (group_id,org_id) references public.groups(id,org_id),
 foreign key (student_id,org_id) references public.students(id,org_id),
 check ((kind='attendance' and status<>'posted') or
        (kind<>'attendance' and status='posted' and length(trim(note))>0))
);
create unique index one_daily_register on public.class_records(org_id,student_id,day) where kind='attendance';
create index class_records_group on public.class_records(group_id,day desc);
create index class_records_student on public.class_records(student_id,day desc);
create index class_records_org on public.class_records(org_id,day desc);
create index class_records_teacher on public.class_records(teacher_id);
alter table public.class_records enable row level security;
revoke all on public.class_records from public, anon, authenticated;
grant select on public.class_records to authenticated;
grant insert (org_id,group_id,student_id,day,kind,status,note) on public.class_records to authenticated;
grant update (status,note) on public.class_records to authenticated;
create policy class_records_read on public.class_records for select to authenticated using (
 public.is_org_admin(org_id) or group_id in (select public.my_teacher_group_ids())
 or student_id in (select public.my_parent_student_ids()));
create policy class_records_write on public.class_records for insert to authenticated with check (
 teacher_id=auth.uid() and public.has_role(org_id,array['teacher'])
 and group_id in (select public.my_teacher_group_ids())
 and exists (select 1 from public.enrollments e join public.students s on s.id=e.student_id
 join public.academic_years y on y.id=e.academic_year_id
 where e.org_id=class_records.org_id and e.group_id=class_records.group_id and e.student_id=class_records.student_id
 and y.is_current and s.status='active')
 and (kind='meeting' or day <= (now() at time zone 'Asia/Kolkata')::date));
create policy class_register_correct on public.class_records for update to authenticated
 using (kind='attendance' and public.has_role(org_id,array['teacher']) and group_id in (select public.my_teacher_group_ids()))
 with check (kind='attendance' and teacher_id=auth.uid() and group_id in (select public.my_teacher_group_ids()));
create function private.class_record_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 new.teacher_id := auth.uid();
 new.updated_at := now();
 return new;
end $$;
revoke all on function private.class_record_stamp() from public,anon,authenticated;
create trigger register_stamp before update on public.class_records for each row execute function private.class_record_stamp();
create trigger audit_class_records after insert or update or delete on public.class_records
 for each row execute function private.audit_row();
