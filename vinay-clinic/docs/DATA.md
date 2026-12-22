# Data

The SQL in `migrations` is the source of truth. All money columns are in paisa. All `timestamptz` values are shown in Asia/Kathmandu.

## Main relations

```mermaid
erDiagram
  user ||--o{ patient_links : holds
  patients ||--o{ patient_links : "shared through"
  patients ||--o{ appointments : books
  services ||--o{ appointments : for
  appointments ||--o| queue_entries : "checks in as"
  patients ||--o{ queue_entries : waits
  queue_entries ||--o| encounters : becomes
  encounters ||--o{ encounter_revisions : finalized
  encounter_revisions ||--o| released_records : shared
  encounter_revisions ||--o| dispensing_requests : prescribes
  medicines ||--o{ medicine_batches : stocked
  medicine_batches ||--o{ stock_movements : changes
  dispensing_requests ||--o{ stock_movements : uses
  patients ||--o{ invoices : owes
  invoices ||--o{ invoice_items : lists
  invoices ||--o{ payments : receives
  patients ||--o{ therapy_plans : follows
  therapy_plans ||--o{ therapy_sessions : schedules
  patients ||--o{ memberships : buys
  health_packages ||--o{ memberships : sold
  patients ||--o{ messages : writes
```

## Accounts

| Table           | Purpose                                          | Columns                                                                                                                                                   |
| --------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`          | Sign-in accounts, role and language              | id, name, email, emailVerified, image, createdAt, updatedAt, twoFactorEnabled, role, phone, language, emailUpdates                                        |
| `session`       | Signed-in devices                                | id, expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId                                                                                  |
| `account`       | Password hashes                                  | id, accountId, providerId, userId, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password, createdAt, updatedAt |
| `verification`  | Email confirmation and reset links               | id, identifier, value, expiresAt, createdAt, updatedAt                                                                                                    |
| `twoFactor`     | Authenticator secrets, encrypted                 | id, secret, backupCodes, userId, verified, failedVerificationCount, lockedUntil                                                                           |
| `rateLimit`     | Sign-in attempt counters                         | id, key, count, lastRequest                                                                                                                               |
| `action_limits` | Limits on bookings, messages and similar actions | key, window_start, count                                                                                                                                  |

## Patients

| Table             | Purpose                                                   | Columns                                                                                                        |
| ----------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `patients`        | One row per person treated, with or without an account    | id, code, full_name, dob, sex, phone, language, address, emergency_contact, created_by, created_at, updated_at |
| `patient_links`   | Which account may see which patient                       | user_id, patient_id, relation, consented_at, revoked_at                                                        |
| `patient_claims`  | One-time codes that connect a clinic record to an account | code_hash, patient_id, created_by, expires_at, used_at                                                         |
| `patient_history` | Allergies, conditions and background                      | patient_id, allergy_status, allergies, conditions, surgeries, medicines, family, lifestyle, updated_at         |

## Visits

| Table                     | Purpose                                 | Columns                                                                                                           |
| ------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `services`                | What can be booked                      | id, name_en, name_ne, description_en, description_ne, duration_minutes, price_paisa, online, active, created_at   |
| `availability_rules`      | Weekly hours                            | id, kind, weekday, opens, closes                                                                                  |
| `availability_exceptions` | Holidays and special days               | id, kind, day, opens, closes, note                                                                                |
| `appointments`            | Bookings                                | id, reference, patient_id, service_id, starts_at, ends_at, status, reason, request_key, created_by, created_at    |
| `appointment_events`      | Booking, moving and cancelling history  | id, appointment_id, patient_id, kind, from_starts_at, to_starts_at, actor, at                                     |
| `intakes`                 | What the patient wrote before the visit | appointment_id, patient_id, complaint, symptoms, duration, conditions, allergies, medicines, notes, updated_at    |
| `token_counters`          | Last token given each day               | day, last                                                                                                         |
| `queue_entries`           | People waiting today                    | id, day, token, patient_id, appointment_id, status, urgent_at, checked_in_at, called_at, started_at, completed_at |
| `queue_events`            | Queue history                           | id, entry_id, from_status, to_status, actor, at                                                                   |
| `urgent_requests`         | Requests to be seen sooner              | id, entry_id, patient_id, reason, status, created_by, created_at, decided_by, decided_at                          |

## Clinical

| Table                  | Purpose                                       | Columns                                                                                                                              |
| ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `encounters`           | The working draft of a consultation           | id, patient_id, queue_entry_id, doctor_id, status, revision, version, chart, private_notes, amendment_reason, created_at, updated_at |
| `encounter_revisions`  | Finalized versions, never changed             | encounter_id, revision, chart, private_notes, amendment_reason, finalized_by, finalized_at                                           |
| `released_records`     | The part of a version shared with the patient | encounter_id, revision, patient_id, visit_date, doctor_name, content, amendment_reason, released_at                                  |
| `follow_ups`           | Return dates                                  | encounter_id, patient_id, due_on, note, urgent, status, created_at                                                                   |
| `medication_adherence` | Doses the patient ticked                      | encounter_id, revision, item, day, slot, patient_id, taken, recorded_by, recorded_at                                                 |
| `templates`            | Reusable advice                               | id, kind, name, body_en, body_ne, active, created_at                                                                                 |
| `medical_documents`    | Uploaded files                                | id, patient_id, uploaded_by, filename, content_type, bytes, sha256, data, scan_status, status, created_at                            |

## Messages

| Table           | Purpose                                       | Columns                                                                                                         |
| --------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `messages`      | Conversation between a patient and the doctor | id, patient_id, sender_id, from_doctor, body, created_at, read_at                                               |
| `notifications` | In-app notices                                | id, user_id, kind, params, href, created_at, read_at                                                            |
| `outbox`        | Emails waiting to be sent                     | id, dedupe_key, user_id, kind, params, href, status, attempts, next_attempt_at, last_error, created_at, sent_at |

## Pharmacy

| Table                 | Purpose                            | Columns                                                                                                      |
| --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `medicines`           | Medicine list                      | id, name, alt_name, formulation, strength, manufacturer, unit, notes, active, created_at, reorder_level      |
| `medicine_batches`    | Stock by batch and expiry          | id, medicine_id, batch_no, expires_on, purchased_on, cost_paisa, price_paisa, location, quantity, created_at |
| `stock_movements`     | Every stock change                 | id, batch_id, kind, delta, note, request_id, actor, at                                                       |
| `dispensing_requests` | Prescriptions waiting for medicine | id, encounter_id, revision, patient_id, items, status, invoice_id, created_at, closed_at                     |

## Panchakarma

| Table                 | Purpose                                  | Columns                                                                                                    |
| --------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `therapies`           | Therapies offered                        | id, name, description, preparation_en, preparation_ne, requirements, duration_minutes, price_paisa, active |
| `therapy_resources`   | Rooms and therapists                     | id, kind, name, active                                                                                     |
| `therapist_therapies` | Which therapist gives which therapy      | therapist_id, therapy_id                                                                                   |
| `resource_blocks`     | Times a room or therapist is unavailable | id, resource_id, starts_at, ends_at, reason                                                                |
| `therapy_plans`       | A patient's course of sessions           | id, patient_id, therapy_id, sessions, valid_until, invoice_id, created_at                                  |
| `therapy_sessions`    | Booked sessions                          | id, plan_id, patient_id, room_id, therapist_id, starts_at, ends_at, prepared, status, note                 |

## Money and packages

| Table              | Purpose                            | Columns                                                                                                     |
| ------------------ | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `invoices`         | Bills                              | id, number, patient_id, status, discount_paisa, total_paisa, created_by, created_at, issued_at, void_reason |
| `invoice_items`    | Lines on a bill                    | id, invoice_id, description, quantity, unit_paisa                                                           |
| `payments`         | Payments and refunds, never edited | id, invoice_id, kind, amount_paisa, method, note, request_key, created_by, created_at                       |
| `health_packages`  | Packages offered                   | id, name_en, name_ne, terms_en, terms_ne, price_paisa, months, is_public, active, created_at                |
| `package_benefits` | What a package includes            | id, package_id, name_en, name_ne, uses                                                                      |
| `memberships`      | Packages bought                    | id, patient_id, package_id, starts_on, ends_on, status, invoice_id, created_at                              |
| `benefit_usage`    | Benefits used                      | id, membership_id, benefit_id, request_key, actor, at                                                       |

## Clinic

| Table             | Purpose                            | Columns                                  |
| ----------------- | ---------------------------------- | ---------------------------------------- |
| `clinic_settings` | Clinic details, rules and features | key, value, is_public, updated_at        |
| `audit_events`    | Who did what                       | id, actor, action, entity, entity_id, at |
