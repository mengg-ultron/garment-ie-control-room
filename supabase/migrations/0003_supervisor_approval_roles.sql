-- Approval decisions are restricted to users with the supervisor role.
-- IE engineers and admins can submit a pending approval request.

create or replace function public.current_user_role()
returns public.member_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

grant execute on function public.current_user_role() to authenticated;

alter table public.study_approvals
  add column if not exists requested_by uuid references auth.users(id) on delete set null;

update public.study_approvals
set requested_by = reviewer_id
where requested_by is null;

alter table public.study_approvals
  alter column reviewer_id drop not null;

drop policy if exists "members can access approvals" on public.study_approvals;

create policy "members can view approvals" on public.study_approvals
for select to authenticated
using (
  exists (
    select 1
    from public.studies s
    where s.id = study_id
      and s.organization_id = public.current_org_id()
  )
);

create policy "members can submit approvals" on public.study_approvals
for insert to authenticated
with check (
  status = 'pending'
  and requested_by = auth.uid()
  and exists (
    select 1
    from public.studies s
    where s.id = study_id
      and s.organization_id = public.current_org_id()
  )
);

create policy "supervisors can review approvals" on public.study_approvals
for update to authenticated
using (
  public.current_user_role() = 'supervisor'
  and exists (
    select 1
    from public.studies s
    where s.id = study_id
      and s.organization_id = public.current_org_id()
  )
)
with check (
  public.current_user_role() = 'supervisor'
  and status in ('approved', 'revision_requested', 'rejected')
);

create or replace function public.enforce_approved_study_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved'
     and coalesce(public.current_user_role()::text, '') <> 'supervisor' then
    raise exception 'Only a supervisor can approve a study';
  end if;

  if old.status = 'approved'
     and new.status <> 'approved'
     and coalesce(public.current_user_role()::text, '') <> 'supervisor' then
    raise exception 'Only a supervisor can change an approved study';
  end if;

  return new;
end;
$$;

drop trigger if exists studies_approval_role_guard on public.studies;
create trigger studies_approval_role_guard
before update on public.studies
for each row execute function public.enforce_approved_study_status();
