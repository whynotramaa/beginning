# Architecture

One Next.js app serves every screen. Pages read on the server, and server actions write. There is no separate API service, queue server or cache server.

```mermaid
flowchart LR
  P[Patient phone] --> N[Next.js app]
  D[Doctor computer] --> N
  W[Waiting-room screen] --> N
  N -->|restricted role, row-level security| DB[(Neon PostgreSQL)]
  N -->|outbox| R[Resend]
  C[Daily cron] --> N
  M[Migration command] -->|owner role| DB
```

## Where things live

| Folder                                            | Contents                                                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `migrations`                                      | Plain SQL: tables, constraints, triggers and row-level security                                          |
| `src/lib/clinic`                                  | Clinic rules, one file per area. Every write goes through these files or a server action beside its page |
| `src/lib`                                         | Database access, sign-in, email, formatting, translation                                                 |
| `src/ui`                                          | Shared components                                                                                        |
| `src/app/(public)`, `(auth)`, `patient`, `doctor` | Screens                                                                                                  |
| `src/messages`                                    | English and Nepali text                                                                                  |
| `tests`, `e2e`                                    | Database and browser tests                                                                               |

## A visit

```mermaid
sequenceDiagram
  participant P as Patient
  participant A as App
  participant D as Doctor
  P->>A: Book a free time
  P->>A: Check in at the clinic
  A-->>P: Token number
  D->>A: Call next, start consultation
  D->>A: Autosave the draft
  D->>A: Finalize version 1
  Note over A: The patient cannot see it yet
  D->>A: Share with patient
  A-->>P: Notification and email without medical details
  P->>A: Read or print the record
```

A finalized version never changes. A correction creates the next version with a written reason.

## Choices worth knowing

- **Database as the last guard.** Row-level security, unique indexes and exclusion constraints hold even if application code has a bug. Two people cannot take the same time, token or stock.
- **Emails use an outbox.** The email row is saved in the same transaction as the change. Sending happens after the response, with retries and an idempotency key.
- **Live screens poll.** The queue and waiting-room screens ask again every few seconds. This works on serverless hosting and recovers from lost connections by itself.
- **Money is stored in paisa** as whole numbers. Payments and refunds are separate rows and are never edited.
- **Times use Asia/Kathmandu**, whatever the server or phone is set to.
- **Audio and video calls are not included.**
