create extension if not exists btree_gist;

alter table medicines add column reorder_level int not null default 0 check (reorder_level >= 0);

create table medical_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients (id),
  uploaded_by text not null references "user" (id),
  filename text not null check (length(filename) between 1 and 200),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png')),
  bytes int not null check (bytes between 1 and 4194304),
  sha256 text not null,
  data bytea not null,
  scan_status text not null default 'UNSCANNED' check (scan_status in ('UNSCANNED', 'REENCODED')),
  status text not null default 'RECEIVED' check (status in ('RECEIVED', 'ACCEPTED', 'WITHDRAWN')),
  created_at timestamptz not null default now(),
  unique (patient_id, sha256)
);

create table medication_adherence (
  encounter_id uuid not null,
  revision int not null,
  item int not null check (item between 0 and 29),
  day date not null,
  slot text not null check (slot in ('morning', 'noon', 'evening', 'night', 'other')),
  patient_id uuid not null references patients (id),
  taken boolean not null,
  recorded_by text not null references "user" (id),
  recorded_at timestamptz not null default now(),
  primary key (encounter_id, revision, item, day, slot),
  foreign key (encounter_id, revision) references released_records (encounter_id, revision)
);
create index on medication_adherence (patient_id, day desc);

create table medicine_batches (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references medicines (id),
  batch_no text not null,
  expires_on date not null,
  purchased_on date not null,
  cost_paisa int not null default 0 check (cost_paisa >= 0),
  price_paisa int not null default 0 check (price_paisa >= 0),
  location text not null default '',
  quantity int not null default 0 constraint enough_stock check (quantity >= 0),
  created_at timestamptz not null default now(),
  unique (medicine_id, batch_no)
);
create index on medicine_batches (medicine_id, expires_on);

create table dispensing_requests (
  id uuid primary key default gen_random_uuid(),
  encounter_id uuid not null,
  revision int not null,
  patient_id uuid not null references patients (id),
  items jsonb not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'DISPENSED', 'CANCELLED')),
  invoice_id uuid references invoices (id),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (encounter_id, revision),
  foreign key (encounter_id, revision) references encounter_revisions (encounter_id, revision)
);

create table stock_movements (
  id bigint generated always as identity primary key,
  batch_id uuid not null references medicine_batches (id),
  kind text not null check (kind in ('PURCHASE', 'DISPENSE', 'RETURN', 'ADJUST', 'EXPIRED', 'DAMAGED')),
  delta int not null check (delta <> 0),
  note text not null default '',
  request_id uuid references dispensing_requests (id),
  actor text not null references "user" (id),
  at timestamptz not null default now(),
  check ((kind in ('PURCHASE', 'RETURN') and delta > 0) or (kind in ('DISPENSE', 'EXPIRED', 'DAMAGED') and delta < 0) or kind = 'ADJUST')
);
create index on stock_movements (batch_id, at desc);

create function apply_stock_movement() returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.medicine_batches set quantity = quantity + new.delta where id = new.batch_id;
  return new;
end $$;
revoke all on function apply_stock_movement() from public;
create trigger stock_movement after insert on stock_movements for each row execute function apply_stock_movement();

create table therapies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  preparation_en text not null default '', preparation_ne text not null default '',
  requirements text not null default '',
  duration_minutes int not null check (duration_minutes between 10 and 480),
  price_paisa int not null default 0 check (price_paisa >= 0),
  active boolean not null default true
);
create table therapy_resources (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('room', 'therapist')),
  name text not null,
  active boolean not null default true,
  unique (kind, name)
);
create table therapist_therapies (
  therapist_id uuid not null references therapy_resources (id),
  therapy_id uuid not null references therapies (id),
  primary key (therapist_id, therapy_id)
);
create table resource_blocks (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references therapy_resources (id),
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  reason text not null default ''
);
create table therapy_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients (id),
  therapy_id uuid not null references therapies (id),
  sessions int not null check (sessions between 1 and 60),
  valid_until date not null,
  invoice_id uuid references invoices (id),
  created_at timestamptz not null default now()
);
create index on therapy_plans (patient_id);
create table therapy_sessions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references therapy_plans (id),
  patient_id uuid not null references patients (id),
  room_id uuid not null references therapy_resources (id),
  therapist_id uuid not null references therapy_resources (id),
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  prepared boolean not null default false,
  status text not null default 'SCHEDULED' check (status in ('SCHEDULED', 'COMPLETED', 'CANCELLED')),
  note text not null default '',
  constraint room_busy exclude using gist (room_id with =, tstzrange(starts_at, ends_at) with &&) where (status = 'SCHEDULED'),
  constraint therapist_busy exclude using gist (therapist_id with =, tstzrange(starts_at, ends_at) with &&) where (status = 'SCHEDULED'),
  constraint patient_busy exclude using gist (patient_id with =, tstzrange(starts_at, ends_at) with &&) where (status = 'SCHEDULED')
);
create index on therapy_sessions (starts_at);
create index on therapy_sessions (plan_id);

create table health_packages (
  id uuid primary key default gen_random_uuid(),
  name_en text not null, name_ne text not null default '',
  terms_en text not null default '', terms_ne text not null default '',
  price_paisa int not null check (price_paisa >= 0),
  months int not null check (months between 1 and 60),
  is_public boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table package_benefits (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references health_packages (id),
  name_en text not null, name_ne text not null default '',
  uses int check (uses > 0)
);
create index on package_benefits (package_id);
create table memberships (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients (id),
  package_id uuid not null references health_packages (id),
  starts_on date not null, ends_on date not null check (ends_on > starts_on),
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'CANCELLED')),
  invoice_id uuid not null references invoices (id),
  created_at timestamptz not null default now(),
  constraint one_membership exclude using gist (patient_id with =, package_id with =, daterange(starts_on, ends_on) with &&) where (status = 'ACTIVE')
);
create table benefit_usage (
  id uuid primary key default gen_random_uuid(),
  membership_id uuid not null references memberships (id),
  benefit_id uuid not null references package_benefits (id),
  request_key uuid not null unique,
  actor text not null references "user" (id),
  at timestamptz not null default now()
);
create index on benefit_usage (membership_id, benefit_id);

do $$ declare t text; begin
  foreach t in array array['medical_documents','medication_adherence','medicine_batches','dispensing_requests','stock_movements','therapies',
    'therapy_resources','therapist_therapies','resource_blocks','therapy_plans','therapy_sessions','health_packages','package_benefits',
    'memberships','benefit_usage'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
  end loop;
  foreach t in array array['medication_adherence','medicine_batches','dispensing_requests','stock_movements','therapist_therapies','resource_blocks'] loop
    execute format('create policy doctor on %I for all using (app_doctor()) with check (app_doctor())', t);
  end loop;
  foreach t in array array['medical_documents','therapy_plans','therapy_sessions','memberships'] loop
    execute format('create policy doctor on %I for all using (app_doctor() or app_system()) with check (app_doctor() or app_system())', t);
    execute format('create policy own on %I for select using (app_has_patient(patient_id))', t);
  end loop;
end $$;

create policy own_upload on medical_documents for insert with check (app_has_patient(patient_id) and uploaded_by = app_uid() and status = 'RECEIVED');
create policy own_withdraw on medical_documents for update using (app_has_patient(patient_id) and uploaded_by = app_uid() and status = 'RECEIVED')
  with check (app_has_patient(patient_id) and status = 'WITHDRAWN');
create policy own on medication_adherence for all using (app_has_patient(patient_id)) with check (app_has_patient(patient_id) and recorded_by = app_uid());
create policy read_all on therapies for select using (true);
create policy admin on therapies for all using (app_admin()) with check (app_admin());
create policy read_all on therapy_resources for select using (true);
create policy admin on therapy_resources for all using (app_admin()) with check (app_admin());
create policy read_public on health_packages for select using (is_public or app_admin() or exists (select 1 from memberships m where m.package_id = health_packages.id));
create policy admin on health_packages for all using (app_admin()) with check (app_admin());
create policy read_visible on package_benefits for select using (exists (select 1 from health_packages h where h.id = package_id));
create policy admin on package_benefits for all using (app_admin()) with check (app_admin());
create policy doctor on benefit_usage for all using (app_doctor()) with check (app_doctor());
create policy own on benefit_usage for select using (exists (select 1 from memberships m where m.id = membership_id));

grant select, insert on medical_documents, medicine_batches, stock_movements, benefit_usage, therapy_plans to {{app}};
grant update (status) on medical_documents to {{app}};
grant update (price_paisa, location) on medicine_batches to {{app}};
grant update (valid_until) on therapy_plans to {{app}};
grant select, insert, update on medication_adherence, dispensing_requests, therapies, therapy_resources, therapy_sessions, health_packages, memberships to {{app}};
grant select, insert, delete on therapist_therapies, resource_blocks, package_benefits to {{app}};
