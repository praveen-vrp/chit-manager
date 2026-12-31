"use client";

import { useState } from "react";
import { chitSummary, chitValue, displayDate, money, myBid, suggestedDate, totalValue, type Bid, type Chit } from "../lib/model";

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong></div>;
}

export function ChitDetail({ chit, onBack, onEdit, onDelete, onBid, onDeleteBid }: {
  chit: Chit;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onBid: (term: number) => void;
  onDeleteBid: (bid: Bid) => void;
}) {
  const summary = chitSummary(chit);
  const bids = new Map(chit.bids.map((bid) => [bid.term_number, bid]));
  const myTerm = myBid(chit)?.term_number ?? Infinity;
  const [rate, setRate] = useState("2.00");
  const [discount, setDiscount] = useState("");
  const rateNumber = Number(rate);
  const discountNumber = discount.trim() === "" ? null : Number(discount);
  const validRate = rate.trim() !== "" && Number.isFinite(rateNumber) && rateNumber >= 0;
  const validDiscount = discountNumber === null || (Number.isFinite(discountNumber) && discountNumber >= 0 && discountNumber <= totalValue(chit));
  const value = validRate ? chitValue(chit, rateNumber, validDiscount ? discountNumber : null) : null;
  const optional = (value: number | null) => value === null ? "—" : money(value);

  return <>
    <button className="button secondary back" onClick={onBack}>← All chits</button>
    <header className="page-head">
      <div>
        <p className="eyebrow">{chit.agent_name}</p>
        <h1>{chit.title}</h1>
        <p>{chit.total_terms} terms × {money(chit.per_time_amount)}, every {chit.interval_months} {chit.interval_months === 1 ? "month" : "months"} from {displayDate(chit.start_date)}</p>
      </div>
      <div className="page-actions">
        <button className="button secondary" onClick={onEdit}>Edit</button>
        <button className="button danger" onClick={onDelete}>Delete</button>
      </div>
    </header>

    <section className="stats" aria-label="Chit summary">
      <Stat label="Chit value" value={money(totalValue(chit))}/>
      <Stat label="You paid" value={money(summary.paid)}/>
      <Stat label="Discount earned" value={money(summary.saved)}/>
      <Stat label="You received" value={summary.taken ? optional(summary.received) : "Not taken yet"}/>
    </section>

    <section className="panel value-panel" aria-label="Value with interest">
      <h2>Value with interest</h2>
      <div className="value-inputs">
        <label>Interest rate per month (%)
          <input inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} aria-invalid={!validRate}/>
        </label>
        {!summary.taken && summary.nextTerm !== null && <label>Upcoming bid discount, if you take term {summary.nextTerm} (₹)
          <input inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} aria-invalid={!validDiscount}/>
        </label>}
      </div>
      {value ? <div className="value-stats">
        <Stat label={`Value now (to ${displayDate(value.nowDate)})`} value={money(value.valueNow)}/>
        {!summary.taken && summary.nextTerm !== null && <Stat label="In hand if you take next" value={value.inHand === null ? "—" : money(value.inHand)}/>}
        <Stat label={`Value at the end (${displayDate(value.endDate)})`} value={money(value.valueEnd)}/>
      </div> : <p className="assumed">Enter a valid interest rate.</p>}
      <p className="assumed">Your payments grown monthly at this rate.{summary.taken ? " Upcoming terms count as full installments." : " The next term is counted as yours with ₹0 paid; later terms are full installments."}</p>
    </section>

    <section className="panel">
      <h2>Terms</h2>
      <ul className="terms">
        {Array.from({ length: chit.total_terms }, (_, index) => {
          const term = index + 1;
          const bid = bids.get(term);
          const next = term === summary.nextTerm;
          return <li key={term} className={bid?.is_mine ? "mine" : next ? "next" : undefined}>
            <div className="term-head">
              <strong>Term {term}</strong>
              <small>{displayDate(bid?.date ?? suggestedDate(chit, term))}</small>
              {bid && (bid.is_mine || bid.taken_by) && <span className="tag">{bid.is_mine ? "You took it" : bid.taken_by}</span>}
              {next && <span className="tag">Next</span>}
            </div>
            {bid && <dl>
              <div><dt>Discount</dt><dd>{optional(bid.bid_discount)}</dd></div>
              <div><dt>{bid.is_mine ? "Installment" : "You paid"}</dt><dd>{money(bid.amount_paid)}{bid.is_mine && " (from payout)"}</dd></div>
              {term > myTerm && <div><dt>Not-taken members paid</dt><dd>{optional(bid.non_taken_amount)}</dd></div>}
              <div><dt>{bid.is_mine ? "You received" : "Winner received"}</dt><dd>{optional(bid.net_in_hand_amount)}</dd></div>
            </dl>}
            {!bid && term < summary.lastTerm && <p className="assumed">Not recorded · {money(chit.per_time_amount)} counted as paid</p>}
            <div className="term-actions">
              <button className={`button ${next ? "primary" : "secondary"}`} aria-label={`${bid ? "Edit" : "Record"} bid for term ${term}`} onClick={() => onBid(term)}>
                {bid ? "Edit" : "Record bid"}
              </button>
              {bid && <button className="button danger" aria-label={`Delete bid for term ${term}`} onClick={() => onDeleteBid(bid)}>Delete</button>}
            </div>
          </li>;
        })}
      </ul>
    </section>
  </>;
}
