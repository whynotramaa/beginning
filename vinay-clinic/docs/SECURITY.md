# Security

## Access

|                                                 | Patient              | Doctor | Super admin |
| ----------------------------------------------- | -------------------- | ------ | ----------- |
| Own and family records                          | Shared versions only |        |             |
| Queue, consultations, pharmacy, messages        |                      | Yes    |             |
| Billing, packages, reports, settings, audit log |                      |        | Yes         |

The doctor's account holds both the doctor and super admin roles. It is created only from the command line.

- The app connects with a role that cannot bypass row-level security. Each transaction states who is acting, and PostgreSQL filters every row.
- Doctor accounts need an authenticator app before the workspace opens. Their sessions end after 12 hours.
- Passwords use Argon2id. Sign-in, registration and recovery attempts are rate limited in the database.
- Private notes and drafts are in tables patients cannot read. Sharing copies only the patient's part into a separate table.
- The waiting-room display receives token numbers only.
- Emails and notifications never contain medical details.
- Record views, finalizing, sharing, payments, settings and exports are written to an append-only audit log.
- Uploads are checked by content, images are re-encoded and files are served as downloads.

## Known limits

- Better Auth stores session tokens unhashed in the database. Treat database access as account access.
- Phone numbers are not verified, because no SMS provider is connected. A phone number can be used to sign in only when exactly one confirmed account has it.
- PDF uploads are not scanned for viruses. The feature is off by default.
- The content security policy allows inline scripts, because Next.js needs them on pages without a nonce.
- No outside penetration test has been done.

## If something goes wrong

1. Change the leaked secret in Neon, Resend or the host settings. A new `BETTER_AUTH_SECRET` signs everyone out and requires the doctor to set up the authenticator again.
2. Delete the rows in `session` to sign everyone out.
3. Read `audit_events` for the period.
4. Restore from a Neon point-in-time branch if data was changed.
