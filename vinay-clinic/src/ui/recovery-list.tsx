import { CopyButton } from "./interactive";

export const RecoveryList = ({ codes }: { codes: string[] }) => (
  <div className="grid gap-3">
    <p className="text-ink2">
      Each code works once if you lose your phone. Keep them somewhere safe. They are not shown again.
    </p>
    <ul className="grid grid-cols-2 gap-1 font-mono text-label">
      {codes.map((c) => (
        <li key={c}>{c}</li>
      ))}
    </ul>
    <div>
      <CopyButton text={codes.join("\n")} label="Copy codes" copied="Copied" />
    </div>
  </div>
);
