import Link from "next/link";
import { ChevronRight, Search, UserPlus } from "runeicons-react";
import { searchPatients } from "@/lib/clinic/patients";
import { withActor } from "@/lib/db";
import { ageFrom } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { en } from "@/messages/en";
import { Avatar, Button, ButtonLink, Card, Empty, Page } from "@/ui/core";
import { ActionForm, Submit, Tick } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { PersonFields } from "@/ui/person-fields";
import { walkIn } from "./actions";

export const metadata = { title: "Patients" };

export default async function Patients({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const [{ actor }, query] = await Promise.all([requireStaff(), searchParams]);
  const term = (query.q ?? "").trim().slice(0, 100),
    page = Math.min(Math.max(Math.trunc(Number(query.page)) || 0, 0), 5000);
  const rows = await withActor(actor, (q) => searchPatients(q, term, page));
  const link = (p: number) => `/doctor/patients?${new URLSearchParams({ q: term, page: String(p) })}`;
  return (
    <Page
      title="Patients"
      action={
        <Sheet
          variant="primary"
          trigger={
            <>
              <UserPlus size={20} />
              New patient
            </>
          }
          title="New patient"
          close="Close"
        >
          <ActionForm action={walkIn} quiet className="grid gap-5">
            <PersonFields t={en.person} />
            <div>
              <Tick name="token" defaultChecked label="Give a token now" />
              <Tick name="confirmed" label="This is a new patient, not a duplicate" />
            </div>
            <Submit>Register</Submit>
          </ActionForm>
        </Sheet>
      }
    >
      <form className="flex gap-2" role="search">
        <input
          className="input bg-s1!"
          type="search"
          name="q"
          defaultValue={term}
          placeholder="Name, phone or patient number"
          aria-label="Search patients"
        />
        <Button type="submit" icon aria-label="Search" className="shrink-0">
          <Search size={20} />
        </Button>
      </form>
      <Card>
        {rows.length ? (
          <ul className="rows">
            {rows.slice(0, 20).map((p) => (
              <li key={p.id}>
                <Link href={`/doctor/patients/${p.id}`} className="group flex items-center gap-4">
                  <Avatar seed={p.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.full_name}</span>
                    <span className="text-ink2">
                      #{p.code}
                      {p.dob && `, ${ageFrom(p.dob)} years`}
                      {p.phone && `, ${p.phone}`}
                    </span>
                  </span>
                  <span className="text-ink3 transition-transform group-hover:translate-x-1">
                    <ChevronRight size={20} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={term ? "No patient matches that" : "No patients yet"}>
            {term ? "Check the spelling, or register them as new." : "Register the first patient to begin."}
          </Empty>
        )}
      </Card>
      {(page > 0 || rows.length > 20) && (
        <nav className="flex justify-between" aria-label="Pages">
          {page > 0 ? <ButtonLink href={link(page - 1)}>Previous</ButtonLink> : <span />}
          {rows.length > 20 && <ButtonLink href={link(page + 1)}>Next</ButtonLink>}
        </nav>
      )}
    </Page>
  );
}
