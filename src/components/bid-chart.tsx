"use client";

import { useState } from "react";
import { money, type Chit } from "../lib/model";

const series = [
  { key: "bid_discount", label: "Discount", color: "#c0742a" },
  { key: "non_taken_amount", label: "Paid by non-taken members", color: "#2f7d57" },
  { key: "net_in_hand_amount", label: "Winner received", color: "#3b5ea8" },
  { key: "cumulative_paid", label: "Total you paid so far", color: "#8a4fa3" },
] as const;

type Key = (typeof series)[number]["key"];

const W = 640, H = 300, left = 64, right = 16, top = 16, bottom = 36;

function niceMax(value: number) {
  if (value <= 0) return 1;
  const unit = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / unit) * unit;
}

function compact(value: number) {
  if (value >= 10000000) return `${+(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `${+(value / 100000).toFixed(2)}L`;
  if (value >= 1000) return `${+(value / 1000).toFixed(1)}k`;
  return String(value);
}

export function BidChart({ chit }: { chit: Chit }) {
  const [hidden, setHidden] = useState<Key[]>([]);
  const sorted = [...chit.bids].sort((a, b) => a.term_number - b.term_number);
  if (sorted.length === 0) return null;
  // Unrecorded earlier terms count as paid in full, like the summary.
  let total = 0;
  let previous = 0;
  const bids = sorted.map((bid) => {
    total += (bid.term_number - previous - 1) * chit.per_time_amount + bid.amount_paid;
    previous = bid.term_number;
    return { id: bid.id, term_number: bid.term_number, bid_discount: bid.bid_discount, non_taken_amount: bid.non_taken_amount, net_in_hand_amount: bid.net_in_hand_amount, cumulative_paid: Math.round(total * 100) / 100 };
  });
  const mine = chit.bids.find((bid) => bid.is_mine);
  const shown = series.filter((line) => !hidden.includes(line.key));
  const max = niceMax(Math.max(0, ...bids.flatMap((bid) => shown.map((line) => bid[line.key] ?? 0))));
  const x = (term: number) => left + (chit.total_terms === 1 ? 0.5 : (term - 1) / (chit.total_terms - 1)) * (W - left - right);
  const y = (value: number) => top + (1 - value / max) * (H - top - bottom);
  const ticks = [0, 1, 2, 3, 4].map((index) => (max * index) / 4);
  const step = Math.max(1, Math.ceil(chit.total_terms / 10));

  return <section className="panel" aria-label="Bid chart">
    <h2>Bid chart</h2>
    <div className="legend">
      {series.map((line) => {
        const on = !hidden.includes(line.key);
        return <button key={line.key} type="button" aria-pressed={on} className={on ? undefined : "off"}
          onClick={() => setHidden(on ? [...hidden, line.key] : hidden.filter((key) => key !== line.key))}>
          <i style={{ background: line.color }}/>{line.label}
        </button>;
      })}
    </div>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Discount, amount paid by non-taken members and winner received for each term">
      {ticks.map((tick) => <g key={tick}>
        <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} stroke="#d9e2d6"/>
        <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#546359">₹{compact(tick)}</text>
      </g>)}
      {Array.from({ length: chit.total_terms }, (_, index) => index + 1).filter((term) => term === 1 || term % step === 0 || term === chit.total_terms).map((term) =>
        <text key={term} x={x(term)} y={H - 14} textAnchor="middle" fontSize="11" fill="#546359">{term}</text>)}
      <text x={(left + W - right) / 2} y={H - 1} textAnchor="middle" fontSize="11" fill="#546359">Term</text>
      {mine && <g>
        <line x1={x(mine.term_number)} x2={x(mine.term_number)} y1={top} y2={H - bottom} stroke="#b3261e" strokeWidth="2" strokeDasharray="5 4"/>
        <text x={x(mine.term_number)} y={top + 10} textAnchor={mine.term_number > chit.total_terms / 2 ? "end" : "start"} dx={mine.term_number > chit.total_terms / 2 ? -6 : 6} fontSize="11" fontWeight="700" fill="#b3261e">You took it (term {mine.term_number})</text>
      </g>}
      {shown.map((line) => {
        const points = bids.filter((bid) => bid[line.key] !== null);
        return <g key={line.key}>
          <polyline fill="none" stroke={line.color} strokeWidth="2.5" strokeLinejoin="round" points={points.map((bid) => `${x(bid.term_number)},${y(bid[line.key] as number)}`).join(" ")}/>
          {points.map((bid) => <circle key={bid.id} cx={x(bid.term_number)} cy={y(bid[line.key] as number)} r={bid.term_number === mine?.term_number ? 6 : 4} fill={line.color} stroke={bid.term_number === mine?.term_number ? "#b3261e" : undefined} strokeWidth="2">
            <title>{`Term ${bid.term_number} · ${line.label}: ${money(bid[line.key] as number)}`}</title>
          </circle>)}
        </g>;
      })}
    </svg>
  </section>;
}
