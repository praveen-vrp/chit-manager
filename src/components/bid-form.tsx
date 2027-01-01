"use client";

import { useState } from "react";
import { bidAmounts, maxDiscount, money, myBid, suggestedDate, type Bid, type Chit } from "../lib/model";
import { FormDialog } from "./form-dialog";

export type BidValues = {
  term_number: number;
  date: string;
  bid_discount: string;
  taken_by: string;
  is_mine: boolean;
  custom_paid: string | null;
  custom_non_taken: string | null;
};

export function BidForm({ chit, term, bid, onSave, onClose }: {
  chit: Chit;
  term: number;
  bid: Bid | undefined;
  onSave: (values: BidValues) => Promise<void>;
  onClose: () => void;
}) {
  const limit = maxDiscount(chit, term);
  const mine = myBid(chit);
  const takenElsewhere = mine && mine.id !== bid?.id ? mine : undefined;
  const tookEarlier = !!takenElsewhere && takenElsewhere.term_number < term;

  const [date, setDate] = useState(bid?.date ?? suggestedDate(chit, term));
  const [discount, setDiscount] = useState(bid ? String(bid.bid_discount ?? "") : limit === 0 ? "0" : "");
  const [isMine, setIsMine] = useState(bid?.is_mine ?? false);
  const [takenBy, setTakenBy] = useState(bid?.taken_by ?? "");
  const [custom, setCustom] = useState(bid?.custom_paid == null ? "" : String(bid.custom_paid));

  const [others, setOthers] = useState(bid?.custom_non_taken == null ? "" : String(bid.custom_non_taken));

  const value = discount === "" ? null : Number(discount);
  const valid = value === null || (value >= 0 && value <= limit);
  const amounts = valid ? bidAmounts(chit, term, value, { isMine, tookEarlier }) : null;

  function toggleMine(next: boolean) {
    setIsMine(next);
    if (next && !takenBy) setTakenBy("Me");
    if (!next && takenBy === "Me") setTakenBy("");
  }

  return <FormDialog title={`Term ${term} bid`} submitLabel="Save bid" onClose={onClose} onSubmit={() =>
    onSave({
      term_number: term, date, bid_discount: discount.trim(), taken_by: takenBy, is_mine: isMine,
      custom_paid: isMine || !custom.trim() ? null : custom.trim(),
      custom_non_taken: isMine || !others.trim() ? null : others.trim(),
    })
  }>
    <label>Bid discount (₹)
      <input autoFocus type="number" inputMode="decimal" min={0} max={limit} step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)}/>
    </label>
    <p className="hint">{limit === 0 ? "Last term: nobody is left to share a discount, so it is ₹0." : `Optional. Up to ${money(limit)}.`}</p>
    {!takenElsewhere && <label className="check">
      <input type="checkbox" checked={isMine} onChange={(event) => toggleMine(event.target.checked)}/>
      I am taking this chit
    </label>}
    {amounts && <div className="preview" role="status">
      {isMine ? <>
        <span>You receive</span><strong>{amounts.netInHand === null ? "—" : money(amounts.netInHand)}</strong>
        <small>{amounts.netInHand === null
          ? "Enter the bid discount to see this."
          : `Chit value − discount − one ${money(chit.per_time_amount)} installment (deducted from the payout, nothing else to pay).`}</small>
      </> : <>
        <span>You pay this term</span><strong>{money(amounts.payable)}</strong>
        <small>{tookEarlier
          ? `Full amount: you already took this chit in term ${takenElsewhere.term_number}.`
          : value === null
            ? "Full amount until a bid discount is entered."
            : amounts.members > 0
              ? `${money(chit.per_time_amount)} − your share ${money(amounts.share)} (${money(value)} ÷ ${amounts.members} members)`
              : "Full amount"}</small>
        {tookEarlier && amounts.nonTaken !== null && <small>Members who have not taken it pay {money(amounts.nonTaken)}</small>}
        {amounts.netInHand !== null && <small>Winner receives {money(amounts.netInHand)}</small>}
      </>}
    </div>}
    <div className="form-grid">
      <label>Taken by (optional)<input maxLength={80} value={takenBy} onChange={(event) => setTakenBy(event.target.value)}/></label>
      <label>Bid date<input required type="date" value={date} onChange={(event) => setDate(event.target.value)}/></label>
      {!isMine && <label className="wide">Actual amount you paid, only if different (₹)
        <input type="number" inputMode="decimal" min={0} step="0.01" placeholder={amounts ? String(amounts.payable) : ""} value={custom} onChange={(event) => setCustom(event.target.value)}/>
      </label>}
      {!isMine && tookEarlier && <label className="wide">Paid by members who have not taken it (₹)
        <input type="number" inputMode="decimal" min={0} step="0.01" placeholder={amounts?.nonTaken == null ? "" : String(amounts.nonTaken)} value={others} onChange={(event) => setOthers(event.target.value)}/>
      </label>}
    </div>
  </FormDialog>;
}
