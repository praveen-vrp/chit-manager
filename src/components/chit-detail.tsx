"use client";

import { useState } from "react";
import { BidChart } from "./bid-chart";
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
  const [receivedRate, setReceivedRate] = useState("2.00");
  const [discount, setDiscount] = useState("");
  const rateNumber = Number(rate);
  const discountNumber = discount.trim() === "" ? null : Number(discount);
  const validRate = rate.trim() !== "" && Number.isFinite(rateNumber) && rateNumber >= 0;
  const validDiscount = discountNumber === null || (Number.isFinite(discountNumber) && discountNumber >= 0 && discountNumber <= totalValue(chit));
  const validReceivedRate = receivedRate.trim() !== "" && Number.isFinite(Number(receivedRate)) && Number(receivedRate) >= 0;
  const value = validRate || validReceivedRate
    ? chitValue(chit, validRate ? rateNumber : 0, validDiscount ? discountNumber : null, validReceivedRate ? Number(receivedRate) : 0)
    : null;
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
      <div className="value-group">
        <h3>On the money you pay</h3>
        <label>Interest rate per month (%)
          <input inputMode="decimal" value={rate} onChange={(event) => setRate(event.target.value)} aria-invalid={!validRate}/>
          <small>Interest you earn on each installment you pay, from its date.</small>
        </label>
        {value && validRate ? <div className="value-stats">
          <Stat label={`Value now (to ${displayDate(value.nowDate)})`} value={money(value.valueNow)}/>
          <Stat label={`Value at the end (${displayDate(value.endDate)})`} value={money(value.valueEnd)}/>
          <Stat label="Total you will have paid at the end" value={money(value.totalPaid)}/>
        </div> : <p className="assumed">Enter a valid interest rate.</p>}
        <p className="assumed">Both values include interest. {summary.taken ? "Upcoming terms are counted as full installments." : "The next term is counted as yours with ₹0 paid, and later terms as full installments."} The total paid has no interest.</p>
      </div>
      <div className="value-group">
        <h3>On the money you receive</h3>
        <div className="value-inputs">
          <label>Interest rate per month (%)
            <input inputMode="decimal" value={receivedRate} onChange={(event) => setReceivedRate(event.target.value)} aria-invalid={!validReceivedRate}/>
            <small>Interest you earn on the chit amount you get, from the day you get it.</small>
          </label>
          {!summary.taken && summary.nextTerm !== null && <label>Upcoming bid discount for term {summary.nextTerm} (₹)
            <input inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} aria-invalid={!validDiscount}/>
            <small>If you take the next term, you get the chit value minus this discount minus one installment.</small>
          </label>}
        </div>
        {value && validReceivedRate ? <div className="value-stats">
          <Stat label={summary.taken ? "Amount you received" : "In hand if you take next"} value={value.payout === null ? "—" : money(value.payout)}/>
          <Stat label={`Value at the end (${displayDate(value.endDate)})`} value={value.receivedEnd === null ? "—" : money(value.receivedEnd)}/>
          <Stat label="Net paid at the end (paid − received)" value={value.netCost === null ? "—" : money(value.netCost)}/>
        </div> : <p className="assumed">Enter a valid interest rate.</p>}
      </div>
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
              <div><dt>You paid</dt><dd>{money(bid.amount_paid)}</dd></div>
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
    <BidChart chit={chit}/>
  </>;
}
