import type { HealthPackage } from "@/lib/clinic/memberships";
import { npr } from "@/lib/format";
import { ActionForm, Hidden, Select, Submit } from "@/ui/form";
import { Sheet } from "@/ui/interactive";
import { startPackage } from "../money";

export const StartPackage = ({ patient, packages }: { patient: string; packages: HealthPackage[] }) =>
  packages.length > 0 && (
    <Sheet size="sm" trigger="Start or renew" title="Start or renew a package" close="Close">
      <ActionForm action={startPackage} className="grid gap-5">
        <Hidden patient={patient} />
        <Select
          label="Package"
          name="package"
          options={packages.map((p) => [p.id, `${p.name_en}, ${npr(p.price_paisa)}, ${p.months} months`])}
        />
        <p className="text-ink2">This creates an issued bill for the full price.</p>
        <Submit>Start package</Submit>
      </ActionForm>
    </Sheet>
  );
