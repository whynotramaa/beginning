# Vinay Ayurved Pharmacy and Clinic

A bilingual clinic platform for one Ayurvedic doctor in Nepal: a public website, a patient app and a doctor workspace.

| Area             | What it does                                                                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site      | Clinic details, services, opening hours, next free times, policies                                                                            |
| Patient app      | Booking, live token, records and prescriptions, daily medicine list, questions to the doctor, bills, therapy, packages, family members        |
| Doctor workspace | Queue, appointments, consultations, corrections, follow-ups, messages, pharmacy, Panchakarma, packages, billing, reports, settings, audit log |
| Waiting room     | A public display that shows token numbers only                                                                                                |

Built with Next.js, PostgreSQL on Neon, Better Auth and Resend.

## Run it on your computer

You need Node 22 or later and an empty PostgreSQL database. A Neon branch works well.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run doctor:create -- doctor@example.com "Dr. Full Name"
npm run dev
```

Without `RESEND_API_KEY`, development emails are written to the `.mail` folder instead of being sent.

## Fonts

The interface uses Instrument Sans, which is open source. The Tether design system is drawn in Haffer XH, a commercial typeface from Displaay, so its files are not in this repository. If your licence covers web use, save them as `public/fonts/haffer-400.woff2` and `public/fonts/haffer-500.woff2` and build again. The folder is ignored by git.

## Environment variables

| Name                     | Where it comes from                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_MIGRATION_URL` | Neon, direct connection, owner role. Used only by the migration and setup commands                                                    |
| `DATABASE_URL`           | Neon, pooled connection, with the role name `clinic_app` and a long random password you choose. The first migration creates this role |
| `BETTER_AUTH_SECRET`     | `openssl rand -base64 32`                                                                                                             |
| `BETTER_AUTH_URL`        | The full address of the site, without a trailing slash                                                                                |
| `RESEND_API_KEY`         | Resend, API keys, sending access only                                                                                                 |
| `EMAIL_FROM`             | An address on a domain verified in Resend                                                                                             |
| `CRON_SECRET`            | `openssl rand -hex 32`                                                                                                                |

Use a new, empty database. The migrations do not read or change any other database.

## Deploy

1. Create a Neon project and copy both connection strings.
2. Verify the sending domain in Resend.
3. Import the repository in Vercel, set the root directory to `vinay-clinic` and add the variables above. Do not add `DATABASE_MIGRATION_URL` to the running app.
4. From your computer, run `db:migrate`, `db:seed` and `doctor:create` against the production database.
5. Sign in as the doctor and scan the authenticator code. The workspace stays closed until this is done.
6. Open Settings. Fill in the clinic details and tick only those that may appear publicly.

`vercel.json` calls `/api/cron` once a day for reminders. Other emails go out straight after the action that caused them. Any failed email is retried on the next action or daily run.

## Checks

```bash
npm run check
npm run test:e2e
```

Tests erase their database, so they refuse any database whose name does not end in `_test`. Set `TEST_DATABASE_URL` and `TEST_DATABASE_MIGRATION_URL` to use your own.

## Before real patients use it

- A lawyer in Nepal should review the privacy, terms, cancellation, consent and emergency pages. They are drafts.
- A fluent medical reader should check the Nepali text.
- The clinic should confirm opening hours, fees and every published detail.
- Turn on point-in-time restore in Neon and try one restore.
- Patient document uploads are off by default. PDF files are not scanned for viruses.

More detail: [architecture](docs/ARCHITECTURE.md), [data](docs/DATA.md), [security](docs/SECURITY.md), [references](docs/REFERENCE_ANALYSIS.md).
