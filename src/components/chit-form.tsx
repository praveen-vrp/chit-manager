"use client";

import { useState } from "react";
import { money, termDate, totalValue, type Chit } from "../lib/model";
import { FormDialog } from "./form-dialog";

export type ChitValues = {
  title: string;
  agent_name: string;
  total_terms: number;
  per_time_amount: string;
  start_date: string;
  interval_months: number;
};

export function ChitForm({ chit, onSave, onClose }: {
  chit: Chit | null;
  onSave: (values: ChitValues) => Promise<void>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(chit?.title ?? "");
  const [agent, setAgent] = useState(chit?.agent_name ?? "");
  const [terms, setTerms] = useState(String(chit?.total_terms ?? ""));
  const [amount, setAmount] = useState(String(chit?.per_time_amount ?? ""));
  const [start, setStart] = useState(chit?.start_date ?? "");
  const [interval, setInterval] = useState(String(chit?.interval_months ?? 6));

  const preview = { total_terms: Number(terms), per_time_amount: Number(amount), start_date: start, interval_months: Number(interval) };

  return <FormDialog title={chit ? "Edit chit" : "New chit"} submitLabel="Save chit" onClose={onClose} onSubmit={() =>
    onSave({ ...preview, title, agent_name: agent, per_time_amount: amount.trim() })
  }>
    <div className="form-grid">
      <label className="wide">Title<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)}/></label>
      <label className="wide">Agent name<input required maxLength={80} value={agent} onChange={(event) => setAgent(event.target.value)}/></label>
      <label>Total terms (members)<input required type="number" inputMode="numeric" min={2} max={200} value={terms} onChange={(event) => setTerms(event.target.value)}/></label>
      <label>Amount per term (₹)<input required type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)}/></label>
      <label>Start date<input required type="date" value={start} onChange={(event) => setStart(event.target.value)}/></label>
      <label>Months between terms<input required type="number" inputMode="numeric" min={1} max={60} value={interval} onChange={(event) => setInterval(event.target.value)}/></label>
    </div>
    {preview.total_terms >= 2 && preview.per_time_amount > 0 && <p className="preview">
      Chit value <strong>{money(totalValue(preview))}</strong>
      {start && preview.interval_months >= 1 && <> · last term {termDate(preview, preview.total_terms).slice(0, 7)}</>}
    </p>}
  </FormDialog>;
}
