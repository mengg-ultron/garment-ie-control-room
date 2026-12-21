-- Garment IE Control Room
-- Initial multi-tenant schema with Row Level Security.

create extension if not exists pgcrypto;

create type public.member_role as enum ('admin', 'ie_engineer', 'supervisor', 'viewer');
create type public.study_type as enum ('time_study', 'production_study', 'method_study');
create type public.study_status as enum ('draft', 'ready_to_measure', 'in_progress', 'analysis', 'waiting_approval', 'approved', 'archived');
create type public.approval_status as enum ('pending', 'approved', 'revision_requested', 'rejected');
create type public.measurement_hand as enum ('left', 'right');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.plants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  code text not null,
  location text,
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  display_name text not null default '',
  role public.member_role not null default 'viewer',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.operators (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  employee_no text not null,
  name text not null,
  department text,
  section text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, employee_no)
);

create table public.machines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  machine_no text not null,
  machine_type text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, machine_no)
);

create table public.processes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text,
  name text not null,
  default_smv numeric(10, 3),
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.studies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  plant_id uuid references public.plants(id) on delete set null,
  study_code text not null,
  study_type public.study_type not null,
  status public.study_status not null default 'draft',
  style_code text not null,
  style_name text,
  line_name text,
  department text default 'Sewing',
  shift_name text,
  target_output integer,
  allowance numeric(8, 4) not null default 1.15,
  study_date date not null default current_date,
  observer_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, study_code)
);

create table public.study_processes (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  process_id uuid references public.processes(id) on delete set null,
  sequence_no integer not null,
  process_name text not null,
  operator_id uuid references public.operators(id) on delete set null,
  machine_id uuid references public.machines(id) on delete set null,
  smv numeric(10, 3),
  created_at timestamptz not null default now(),
  unique (study_id, sequence_no)
);

create table public.time_observations (
  id uuid primary key default gen_random_uuid(),
  study_process_id uuid not null references public.study_processes(id) on delete cascade,
  observation_no integer not null,
  cycle_time_seconds numeric(12, 3) not null check (cycle_time_seconds >= 0),
  rating_percent numeric(6, 2) not null default 100 check (rating_percent >= 0),
  basic_time_seconds numeric(12, 3) generated always as (cycle_time_seconds * rating_percent / 100) stored,
  recorded_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  note text,
  unique (study_process_id, observation_no)
);

create table public.production_output_events (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  recorded_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  note text
);

create table public.downtimes (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  reason text not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer generated always as (
    case when ended_at is null then null else greatest(0, extract(epoch from ended_at - started_at)::integer) end
  ) stored,
  recorded_by uuid references auth.users(id) on delete set null,
  note text,
  check (ended_at is null or ended_at >= started_at)
);

create table public.method_movements (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  sequence_no integer not null,
  hand public.measurement_hand not null,
  symbol text not null,
  process_description text,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer generated always as (
    case when ended_at is null then null else greatest(0, extract(epoch from ended_at - started_at)::integer) end
  ) stored,
  created_at timestamptz not null default now(),
  unique (study_id, sequence_no, hand)
);

create table public.study_reports (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  report_type text not null default 'summary',
  file_url text,
  report_text text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.study_approvals (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.studies(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete restrict,
  status public.approval_status not null default 'pending',
  note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index studies_org_status_idx on public.studies(organization_id, status);
create index studies_org_date_idx on public.studies(organization_id, study_date desc);
create index time_observations_process_idx on public.time_observations(study_process_id, observation_no);
create index output_events_study_time_idx on public.production_output_events(study_id, recorded_at);
create index downtimes_study_time_idx on public.downtimes(study_id, started_at);

create or replace function public.current_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid();
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();
create trigger studies_touch_updated_at before update on public.studies
for each row execute function public.touch_updated_at();

alter table public.organizations enable row level security;
alter table public.plants enable row level security;
alter table public.profiles enable row level security;
alter table public.operators enable row level security;
alter table public.machines enable row level security;
alter table public.processes enable row level security;
alter table public.studies enable row level security;
alter table public.study_processes enable row level security;
alter table public.time_observations enable row level security;
alter table public.production_output_events enable row level security;
alter table public.downtimes enable row level security;
alter table public.method_movements enable row level security;
alter table public.study_reports enable row level security;
alter table public.study_approvals enable row level security;

create policy "members can view their organization" on public.organizations
for select to authenticated using (id = public.current_org_id());

create policy "members can access plant data" on public.plants
for all to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
create policy "members can view profiles in organization" on public.profiles
for select to authenticated using (organization_id = public.current_org_id() or id = auth.uid());
create policy "members can access operators" on public.operators
for all to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
create policy "members can access machines" on public.machines
for all to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
create policy "members can access processes" on public.processes
for all to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
create policy "members can access studies" on public.studies
for all to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());

create policy "members can access study processes" on public.study_processes
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));
create policy "members can access time observations" on public.time_observations
for all to authenticated using (exists (select 1 from public.study_processes sp join public.studies s on s.id = sp.study_id where sp.id = study_process_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.study_processes sp join public.studies s on s.id = sp.study_id where sp.id = study_process_id and s.organization_id = public.current_org_id()));
create policy "members can access production events" on public.production_output_events
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));
create policy "members can access downtimes" on public.downtimes
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));
create policy "members can access method movements" on public.method_movements
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));
create policy "members can access reports" on public.study_reports
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));
create policy "members can access approvals" on public.study_approvals
for all to authenticated using (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()))
with check (exists (select 1 from public.studies s where s.id = study_id and s.organization_id = public.current_org_id()));

-- Realtime is enabled only for event tables used by live measurement screens.
alter publication supabase_realtime add table public.production_output_events;
alter publication supabase_realtime add table public.downtimes;
