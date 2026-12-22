import { SYSTEM, pool, withActor } from "../src/lib/db";

await withActor({ ...SYSTEM, admin: true }, async (q) => {
  const [{ n }] = (await q<{ n: number }>`select count(*)::int n from services`) as [{ n: number }];
  if (n) return console.log("already seeded, nothing changed");
  await q`insert into services (name_en, name_ne, description_en, description_ne, duration_minutes, created_at) values
    ('OPD consultation', 'ओपीडी परामर्श', 'A first visit with the doctor.', 'चिकित्सकसँग पहिलो भेट।', 15, now()),
    ('Follow-up consultation', 'पुनः परामर्श', 'A return visit after an earlier consultation.', 'अघिल्लो परामर्शपछिको भेट।', 15, now() + interval '1 second')`;
  for (let d = 0; d < 7; d++) {
    await q`insert into availability_rules (kind, weekday, opens, closes) values
      ('consultation', ${d}, '09:00', '12:00'), ('consultation', ${d}, '16:00', '21:00'), ('communication', ${d}, '17:00', '18:00')`;
  }
  console.log("seeded services and opening hours");
});
await pool().end();
