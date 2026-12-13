create schema if not exists private;

create type public.field_type as enum ('text', 'number', 'dropdown', 'date', 'checkbox', 'url');
create type public.option_kind as enum ('status', 'resume', 'custom');
create type public.status_key as enum (
  'applied', 'screening', 'assessment', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'
);

create table public.column_definitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (btrim(name) <> ''),
  field_type public.field_type not null,
  display_order integer not null default 0,
  is_visible boolean not null default true,
  is_archived boolean not null default false,
  unique (user_id, id)
);

create table public.dropdown_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind public.option_kind not null,
  column_id uuid,
  status_key public.status_key,
  label text not null check (btrim(label) <> ''),
  color text,
  display_order integer not null default 0,
  is_archived boolean not null default false,
  unique (user_id, id),
  unique (user_id, status_key),
  foreign key (user_id, column_id) references public.column_definitions (user_id, id),
  check ((kind = 'custom') = (column_id is not null)),
  check (kind = 'status' or status_key is null)
);

create index options_by_field on public.dropdown_options (user_id, kind, column_id, display_order);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  company text not null check (btrim(company) <> ''),
  position text not null check (btrim(position) <> ''),
  status_id uuid not null,
  date_applied date not null default current_date,
  salary numeric check (salary >= 0 and salary < 'Infinity'::numeric),
  website text,
  notes text,
  resume_id uuid,
  custom_fields jsonb not null default '{}' check (jsonb_typeof(custom_fields) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, status_id) references public.dropdown_options (user_id, id),
  foreign key (user_id, resume_id) references public.dropdown_options (user_id, id)
);

create index applications_by_date on public.applications (user_id, date_applied desc);
create index applications_by_status on public.applications (user_id, status_id);
create index applications_by_resume on public.applications (user_id, resume_id);

create table public.status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  application_id uuid not null,
  status_id uuid not null,
  sequence integer not null check (sequence > 0),
  changed_at timestamptz not null default now(),
  foreign key (user_id, application_id) references public.applications (user_id, id) on delete cascade,
  foreign key (user_id, status_id) references public.dropdown_options (user_id, id),
  unique (user_id, application_id, sequence)
);

create index history_by_status on public.status_history (user_id, status_id);

alter table public.column_definitions enable row level security;
alter table public.dropdown_options enable row level security;
alter table public.applications enable row level security;
alter table public.status_history enable row level security;

create policy own_columns on public.column_definitions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_options on public.dropdown_options for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_applications on public.applications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_history on public.status_history for select to authenticated
  using (user_id = (select auth.uid()));

-- Replace project-specific default grants. Archive fields and options to preserve references.
revoke all on public.column_definitions, public.dropdown_options, public.applications,
  public.status_history from public, anon, authenticated;
grant select on public.column_definitions, public.dropdown_options, public.applications,
  public.status_history to authenticated;
grant insert, update (name, display_order, is_visible, is_archived)
  on public.column_definitions to authenticated;
grant insert, update (label, color, display_order, is_archived)
  on public.dropdown_options to authenticated;
grant insert, delete, update (company, position, status_id, date_applied, salary, website,
  notes, resume_id, custom_fields) on public.applications to authenticated;

-- Called after sign-in. Never overwrite renamed, reordered or archived options.
create function public.ensure_default_statuses() returns void
language sql security invoker set search_path = '' as $$
  insert into public.dropdown_options (kind, status_key, label, color, display_order)
  values
    ('status', 'applied', 'Applied', 'blue', 0),
    ('status', 'screening', 'Screening', 'cyan', 1),
    ('status', 'assessment', 'Assessment', 'amber', 2),
    ('status', 'interview', 'Interview', 'purple', 3),
    ('status', 'offer', 'Offer', 'green', 4),
    ('status', 'rejected', 'Rejected', 'red', 5),
    ('status', 'ghosted', 'Ghosted', 'grey', 6),
    ('status', 'withdrawn', 'Withdrawn', 'orange', 7)
  on conflict (user_id, status_key) do nothing;
$$;

revoke all on function public.ensure_default_statuses() from public, anon;
grant execute on function public.ensure_default_statuses() to authenticated;

create function private.validate_option() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind = 'custom' and not exists (
    select 1 from public.column_definitions
    where user_id = new.user_id and id = new.column_id and field_type = 'dropdown'
  ) then
    raise exception 'Option requires a dropdown column' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger validate_option before insert or update of column_id, kind on public.dropdown_options
  for each row execute function private.validate_option();

-- Foreign keys enforce ownership. Also check option kinds and IDs embedded in JSON.
create function private.validate_application() returns trigger
language plpgsql set search_path = '' as $$
declare
  field record;
  expected public.field_type;
begin
  if tg_op = 'UPDATE' then
    new.updated_at := statement_timestamp();
  end if;

  if not exists (
    select 1 from public.dropdown_options
    where user_id = new.user_id and id = new.status_id and kind = 'status'
  ) then
    raise exception 'Invalid interview status' using errcode = '23503';
  end if;
  if new.resume_id is not null and not exists (
    select 1 from public.dropdown_options
    where user_id = new.user_id and id = new.resume_id and kind = 'resume'
  ) then
    raise exception 'Invalid resume' using errcode = '23503';
  end if;

  for field in select * from jsonb_each(new.custom_fields) loop
    select field_type into expected from public.column_definitions
      where user_id = new.user_id and id = field.key::uuid;
    if not found then
      raise exception 'Unknown custom column' using errcode = '23503';
    end if;
    if field.value = 'null'::jsonb then
      continue;
    end if;
    if expected = 'dropdown' then
      if not exists (
        select 1 from public.dropdown_options
        where user_id = new.user_id and column_id = field.key::uuid
          and id = (field.value #>> '{}')::uuid
      ) then
        raise exception 'Invalid custom option' using errcode = '23503';
      end if;
    elsif not (case expected
      when 'number' then jsonb_typeof(field.value) = 'number'
      when 'checkbox' then jsonb_typeof(field.value) = 'boolean'
      when 'date' then jsonb_typeof(field.value) = 'string'
        and (field.value #>> '{}') ~ '^\d{4}-\d{2}-\d{2}$'
        and pg_input_is_valid(field.value #>> '{}', 'date')
      else jsonb_typeof(field.value) = 'string'
    end) then
      raise exception 'Invalid value for custom column %', field.key using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

create trigger validate_application before insert or update on public.applications
  for each row execute function private.validate_application();

-- Only this trigger can append history for a client. Updating the parent row serializes
-- transitions for each application, even when multiple changes share a timestamp.
create function private.record_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status_id is distinct from old.status_id then
    insert into public.status_history (user_id, application_id, status_id, sequence)
    select new.user_id, new.id, new.status_id, coalesce(max(sequence), 0) + 1
    from public.status_history
    where user_id = new.user_id and application_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.record_status(), private.validate_option(),
  private.validate_application() from public, anon, authenticated;

create trigger record_status after insert or update of status_id on public.applications
  for each row execute function private.record_status();
