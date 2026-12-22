"use client";

import { useState } from "react";
import { Plus, X } from "runeicons-react";
import { npr, toPaisa } from "@/lib/format";
import { Button } from "@/ui/core";
import { ActionForm, Field, Hidden, Submit } from "@/ui/form";
import { Digits } from "@/ui/interactive";
import { newInvoice } from "../money";

type Line = { key: number; quantity: string; price: string };

export function InvoiceForm({ patient }: { patient: string }) {
  const [lines, setLines] = useState<Line[]>([{ key: 0, quantity: "1", price: "" }]);
  const [discount, setDiscount] = useState("");
  const change = (key: number, patch: Partial<Line>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const total =
    lines.reduce((s, l) => s + (toPaisa(l.price) || 0) * (Number(l.quantity) || 0), 0) - (toPaisa(discount) || 0);
  return (
    <ActionForm action={newInvoice} quiet className="grid gap-5">
      <Hidden patient={patient} />
      {lines.map((l, n) => (
        <div key={l.key} className="rise grid grid-cols-[1fr_1fr_auto] items-end gap-3">
          <div className="col-span-full">
            <Field label={`Item ${n + 1}`} name="description" required maxLength={200} />
          </div>
          <Field
            label="Quantity"
            name="quantity"
            type="number"
            min={1}
            max={1000}
            required
            value={l.quantity}
            onChange={(e) => change(l.key, { quantity: e.target.value })}
          />
          <Field
            label="Price each (NPR)"
            name="price"
            inputMode="decimal"
            required
            value={l.price}
            onChange={(e) => change(l.key, { price: e.target.value })}
          />
          <Button
            variant="ghost"
            icon
            disabled={lines.length === 1}
            aria-label={`Remove item ${n + 1}`}
            onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}
          >
            <X size={20} />
          </Button>
        </div>
      ))}
      <div>
        <Button
          size="sm"
          onClick={() => setLines((all) => [...all, { key: all.at(-1)!.key + 1, quantity: "1", price: "" }])}
        >
          <Plus size={18} />
          Add item
        </Button>
      </div>
      <Field
        label="Discount (NPR)"
        name="discount"
        inputMode="decimal"
        value={discount}
        onChange={(e) => setDiscount(e.target.value)}
      />
      <p className="flex items-center justify-between border-t border-line pt-4 text-title font-semibold">
        <span>Total</span>
        <Digits value={npr(Math.max(total, 0))} />
      </p>
      <Submit>Create bill</Submit>
    </ActionForm>
  );
}
