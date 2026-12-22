create function app_uid() returns text language sql stable as $$ select nullif(current_setting('app.user_id', true), '') $$;
create function app_doctor() returns boolean language sql stable as $$ select coalesce(current_setting('app.doctor', true), '') = 'on' $$;
create function app_admin() returns boolean language sql stable as $$ select coalesce(current_setting('app.admin', true), '') = 'on' $$;
create function app_system() returns boolean language sql stable as $$ select coalesce(current_setting('app.system', true), '') = 'on' $$;

create table clinic_settings (
  key text primary key,
  value text not null default '',
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  name_en text not null, name_ne text not null default '',
  description_en text not null default '', description_ne text not null default '',
  duration_minutes int not null check (duration_minutes between 5 and 240),
  price_paisa int not null default 0 check (price_paisa >= 0),
  online boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table availability_rules (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('consultation', 'communication')),
  weekday int not null check (weekday between 0 and 6),
  opens time not null, closes time not null,
  check (closes > opens),
  unique (kind, weekday, opens)
);

create table availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('consultation', 'communication')),
  day date not null,
  opens time, closes time,
  note text not null default '',
  check ((opens is null and closes is null) or closes > opens)
);
create index on availability_exceptions (day);

create table patients (
  id uuid primary key default gen_random_uuid(),
  code bigint generated always as identity (start with 1001) unique,
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  dob date check (dob > '1900-01-01'),
  sex text not null default 'unspecified' check (sex in ('female', 'male', 'other', 'unspecified')),
  phone text,
  language text not null default 'en' check (language in ('en', 'ne')),
  address text not null default '',
  emergency_contact text not null default '',
  created_by text references "user" (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on patients (phone);
create index on patients (lower(full_name) text_pattern_ops);

create table patient_links (
  user_id text not null references "user" (id),
  patient_id uuid not null references patients (id),
  relation text not null check (relation in ('self', 'child', 'parent', 'spouse', 'other')),
  consented_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, patient_id)
);
create unique index one_self_per_user on patient_links (user_id) where relation = 'self' and revoked_at is null;
create index on patient_links (patient_id);

create function app_has_patient(pid uuid) returns boolean language sql stable as $$
  select exists (select 1 from patient_links l where l.user_id = app_uid() and l.patient_id = pid and l.revoked_at is null)
$$;

create table patient_claims (
  code_hash text primary key,
  patient_id uuid not null references patients (id),
  created_by text not null references "user" (id),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table patient_history (
  patient_id uuid primary key references patients (id),
  allergy_status text not null default 'unassessed' check (allergy_status in ('unassessed', 'none', 'known')),
  allergies text not null default '', conditions text not null default '', surgeries text not null default '',
  medicines text not null default '', family text not null default '', lifestyle text not null default '',
  updated_at timestamptz not null default now()
);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  patient_id uuid not null references patients (id),
  service_id uuid not null references services (id),
  starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'BOOKED'
    check (status in ('BOOKED', 'CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
  reason text not null default '',
  request_key uuid unique,
  created_by text not null references "user" (id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  constraint appointments_no_overlap exclude using gist (tstzrange(starts_at, ends_at) with &&)
    where (status in ('BOOKED', 'CHECKED_IN', 'IN_CONSULTATION'))
);
create index on appointments (starts_at);
create index on appointments (patient_id, starts_at desc);

create table appointment_events (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references appointments (id),
  patient_id uuid not null references patients (id),
  kind text not null,
  from_starts_at timestamptz, to_starts_at timestamptz,
  actor text references "user" (id),
  at timestamptz not null default now()
);
create index on appointment_events (appointment_id);

create table intakes (
  appointment_id uuid primary key references appointments (id),
  patient_id uuid not null references patients (id),
  complaint text not null default '', symptoms text not null default '', duration text not null default '',
  conditions text not null default '', allergies text not null default '', medicines text not null default '',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table token_counters (day date primary key, last int not null);

create table queue_entries (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  token int not null,
  patient_id uuid not null references patients (id),
  appointment_id uuid unique references appointments (id),
  status text not null default 'WAITING'
    check (status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED', 'COMPLETED', 'CANCELLED')),
  urgent_at timestamptz,
  checked_in_at timestamptz not null default now(),
  called_at timestamptz, started_at timestamptz, completed_at timestamptz,
  unique (day, token)
);
create unique index one_active_consultation on queue_entries (day) where status = 'IN_CONSULTATION';
create unique index one_active_entry_per_patient on queue_entries (day, patient_id)
  where status in ('WAITING', 'CALLED', 'IN_CONSULTATION', 'SKIPPED');

create table queue_events (
  id bigint generated always as identity primary key,
  entry_id uuid not null references queue_entries (id),
  from_status text, to_status text not null,
  actor text references "user" (id),
  at timestamptz not null default now()
);

create table urgent_requests (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references queue_entries (id),
  patient_id uuid not null references patients (id),
  reason text not null check (length(reason) between 3 and 1000),
  status text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  created_by text not null references "user" (id),
  created_at timestamptz not null default now(),
  decided_by text references "user" (id), decided_at timestamptz
);
create unique index one_open_urgent on urgent_requests (entry_id) where status = 'PENDING';

create table encounters (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients (id),
  queue_entry_id uuid unique references queue_entries (id),
  doctor_id text not null references "user" (id),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'FINALIZED')),
  revision int not null default 0,
  version int not null default 1,
  chart jsonb not null default '{}',
  private_notes text not null default '',
  amendment_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on encounters (patient_id, created_at desc);

create table encounter_revisions (
  encounter_id uuid not null references encounters (id),
  revision int not null,
  chart jsonb not null,
  private_notes text not null,
  amendment_reason text not null default '',
  finalized_by text not null references "user" (id),
  finalized_at timestamptz not null default now(),
  primary key (encounter_id, revision)
);

create table released_records (
  encounter_id uuid not null,
  revision int not null,
  patient_id uuid not null references patients (id),
  visit_date timestamptz not null,
  doctor_name text not null,
  content jsonb not null,
  amendment_reason text not null default '',
  released_at timestamptz not null default now(),
  primary key (encounter_id, revision),
  foreign key (encounter_id, revision) references encounter_revisions (encounter_id, revision)
);
create index on released_records (patient_id, visit_date desc);

create table follow_ups (
  encounter_id uuid primary key references encounters (id),
  patient_id uuid not null references patients (id),
  due_on date not null,
  note text not null default '',
  urgent boolean not null default false,
  status text not null default 'OPEN' check (status in ('OPEN', 'DONE', 'CANCELLED')),
  created_at timestamptz not null default now()
);
create index on follow_ups (due_on) where status = 'OPEN';

create table medicines (
  id uuid primary key default gen_random_uuid(),
  name text not null, alt_name text not null default '',
  formulation text not null, strength text not null default '', manufacturer text not null default '',
  unit text not null default '', notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index on medicines (lower(name), formulation, lower(strength), lower(manufacturer));

create table templates (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('pathya', 'note', 'follow_up')),
  name text not null,
  body_en text not null default '', body_ne text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients (id),
  sender_id text not null references "user" (id),
  from_doctor boolean not null,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on messages (patient_id, created_at);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references "user" (id),
  kind text not null,
  params jsonb not null default '{}',
  href text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on notifications (user_id, created_at desc);

create table outbox (
  id bigint generated always as identity primary key,
  dedupe_key text not null unique,
  user_id text not null references "user" (id),
  kind text not null,
  params jsonb not null default '{}',
  href text not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'SENT', 'DEAD')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index on outbox (next_attempt_at) where status = 'PENDING';

create table invoices (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  patient_id uuid not null references patients (id),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'ISSUED', 'VOID')),
  discount_paisa int not null default 0 check (discount_paisa >= 0),
  total_paisa int not null default 0 check (total_paisa >= 0),
  created_by text not null references "user" (id),
  created_at timestamptz not null default now(),
  issued_at timestamptz,
  void_reason text
);
create index on invoices (patient_id, created_at desc);

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices (id),
  description text not null check (length(description) between 1 and 200),
  quantity int not null check (quantity between 1 and 1000),
  unit_paisa int not null check (unit_paisa between 0 and 100000000)
);
create index on invoice_items (invoice_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices (id),
  kind text not null check (kind in ('PAYMENT', 'REFUND')),
  amount_paisa int not null check (amount_paisa > 0),
  method text not null check (method in ('cash', 'bank', 'digital')),
  note text not null default '',
  request_key uuid not null unique,
  created_by text not null references "user" (id),
  created_at timestamptz not null default now()
);
create index on payments (invoice_id);

create table audit_events (
  id bigint generated always as identity primary key,
  actor text references "user" (id),
  action text not null,
  entity text not null default '', entity_id text not null default '',
  at timestamptz not null default now()
);
create index on audit_events (at desc);

create table action_limits (
  key text primary key, window_start timestamptz not null default now(), count int not null default 1
);

do $$ declare t text; begin
  foreach t in array array['clinic_settings','services','availability_rules','availability_exceptions','patients','patient_links',
    'patient_claims','patient_history','appointments','appointment_events','intakes','token_counters','queue_entries','queue_events',
    'urgent_requests','encounters','encounter_revisions','released_records','follow_ups','medicines','templates','messages',
    'notifications','outbox','invoices','invoice_items','payments','audit_events','action_limits'] loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
  end loop;
end $$;

create policy read_public on clinic_settings for select using (is_public or app_doctor() or app_admin() or app_system());
create policy write_admin on clinic_settings for all using (app_admin()) with check (app_admin());
create policy read_all on services for select using (true);
create policy write_admin on services for all using (app_admin()) with check (app_admin());
create policy read_all on availability_rules for select using (true);
create policy write_admin on availability_rules for all using (app_admin()) with check (app_admin());
create policy read_all on availability_exceptions for select using (true);
create policy write_admin on availability_exceptions for all using (app_admin()) with check (app_admin());

create policy staff on patients for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on patients for select using (app_has_patient(id));
create policy own_update on patients for update using (app_has_patient(id)) with check (app_has_patient(id));

create policy staff on patient_links for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on patient_links for select using (user_id = app_uid());
create policy own_revoke on patient_links for update using (user_id = app_uid()) with check (user_id = app_uid() and revoked_at is not null);

create policy staff on patient_claims for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy staff on patient_history for all using (app_doctor()) with check (app_doctor());

create policy staff on appointments for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on appointments for all using (app_has_patient(patient_id)) with check (app_has_patient(patient_id));
create policy staff on appointment_events for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on appointment_events for all using (app_has_patient(patient_id)) with check (app_has_patient(patient_id));
create policy staff on intakes for all using (app_doctor()) with check (app_doctor());
create policy own on intakes for all using (app_has_patient(patient_id)) with check (app_has_patient(patient_id));

create policy staff on token_counters for all using (app_doctor()) with check (app_doctor());
create policy staff on queue_entries for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on queue_entries for select using (app_has_patient(patient_id));
create policy staff on queue_events for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy staff on urgent_requests for all using (app_doctor()) with check (app_doctor());
create policy own_read on urgent_requests for select using (app_has_patient(patient_id));
create policy own_create on urgent_requests for insert with check (app_has_patient(patient_id) and status = 'PENDING' and created_by = app_uid());

create policy doctor_only on encounters for all using (app_doctor()) with check (app_doctor());
create policy doctor_only on encounter_revisions for all using (app_doctor()) with check (app_doctor());
create policy staff on released_records for all using (app_doctor()) with check (app_doctor());
create policy own on released_records for select using (app_has_patient(patient_id));
create policy staff on follow_ups for all using (app_doctor() or app_system()) with check (app_doctor() or app_system());
create policy own on follow_ups for select using (app_has_patient(patient_id));
create policy doctor_only on medicines for all using (app_doctor()) with check (app_doctor());
create policy doctor_only on templates for all using (app_doctor()) with check (app_doctor());

create policy staff on messages for all using (app_doctor()) with check (app_doctor());
create policy own_read on messages for select using (app_has_patient(patient_id));
create policy own_send on messages for insert with check (app_has_patient(patient_id) and not from_doctor and sender_id = app_uid());
create policy own_mark on messages for update using (app_has_patient(patient_id) and from_doctor) with check (app_has_patient(patient_id) and from_doctor);

create policy own on notifications for all using (user_id = app_uid()) with check (user_id = app_uid());
create policy create_any on notifications for insert with check (app_doctor() or app_system());
create policy system_only on outbox for all using (app_system()) with check (app_system());
create policy enqueue on outbox for insert with check (app_doctor() or user_id = app_uid());

create policy staff on invoices for all using (app_admin() or app_system()) with check (app_admin());
create policy own on invoices for select using (status <> 'DRAFT' and app_has_patient(patient_id));
create policy staff on invoice_items for all using (app_admin() or app_system()) with check (app_admin());
create policy own on invoice_items for select using (exists (select 1 from invoices i where i.id = invoice_id));
create policy staff on payments for all using (app_admin() or app_system()) with check (app_admin());
create policy own on payments for select using (exists (select 1 from invoices i where i.id = invoice_id));

create policy append on audit_events for insert with check (app_system() or actor is not distinct from app_uid());
create policy admin_read on audit_events for select using (app_admin());
create policy any_actor on action_limits for all using (true) with check (true);

grant usage on schema public to {{app}};
grant select, insert, update on clinic_settings, services, patients, patient_links, patient_claims, patient_history, appointments, intakes,
  token_counters, queue_entries, urgent_requests, encounters, follow_ups, medicines, templates, notifications, outbox,
  invoices to {{app}};
grant select, insert, update, delete on availability_rules, availability_exceptions, invoice_items, action_limits to {{app}};
grant select, insert on appointment_events, queue_events, encounter_revisions, released_records, payments, audit_events, messages to {{app}};
grant update (read_at) on messages to {{app}};
revoke create on schema public from public;
