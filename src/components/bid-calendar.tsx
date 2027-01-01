"use client";

import { useState } from "react";
import { displayDate, money, suggestedDate, type Chit } from "../lib/model";

type CalendarEvent = { chitId: string; title: string; term: number; date: string; kind: "done" | "mine" | "missing" | "upcoming"; text: string; per: number; paid: number };

function events(chits: Chit[]) {
  const list: CalendarEvent[] = [];
  for (const chit of chits) {
    const bids = new Map(chit.bids.map((bid) => [bid.term_number, bid]));
    const last = Math.max(0, ...chit.bids.map((bid) => bid.term_number));
    for (let term = 1; term <= chit.total_terms; term++) {
      const bid = bids.get(term);
      const base = { chitId: chit.id, title: chit.title, term, per: chit.per_time_amount, paid: 0 };
      if (bid) {
        list.push(bid.is_mine
          ? { ...base, date: bid.date, kind: "mine", text: `You took it · received ${bid.net_in_hand_amount === null ? "—" : money(bid.net_in_hand_amount)}` }
          : { ...base, paid: bid.amount_paid, date: bid.date, kind: "done", text: `You paid ${money(bid.amount_paid)}` });
      } else if (term < last) {
        list.push({ ...base, date: suggestedDate(chit, term), kind: "missing", text: `Not recorded · ${money(chit.per_time_amount)} counted as paid` });
      } else {
        list.push({ ...base, date: suggestedDate(chit, term), kind: "upcoming", text: "Tentative date" });
      }
    }
  }
  return list.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function BidCalendar({ chits, onOpen }: { chits: Chit[]; onOpen: (id: string) => void }) {
  const all = events(chits);
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return Date.UTC(today.getFullYear(), today.getMonth(), 1);
  });
  const first = new Date(month);
  const key = first.toISOString().slice(0, 7);
  const shift = (by: number) => setMonth(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + by, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const inMonth = all.filter((item) => item.date.startsWith(key));
  const paidThisMonth = Math.round(inMonth.reduce((sum, item) => sum + item.paid, 0) * 100) / 100;
  const byDay = (day: number) => inMonth.filter((item) => Number(item.date.slice(8)) === day);

  return <section className="panel calendar" aria-label="Bid calendar">
    <div className="calendar-head">
      <button className="button secondary" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
      <h2>{monthName.format(first)}</h2>
      <button className="button secondary" onClick={() => shift(1)} aria-label="Next month">›</button>
    </div>
    <p className="month-total">Paid this month <strong>{money(paidThisMonth)}</strong></p>
    <div className="legend-dots">
      <span><i className="dot done"/>Bid recorded</span><span><i className="dot mine"/>You took it</span>
      <span><i className="dot missing"/>Not recorded</span><span><i className="dot upcoming"/>Upcoming (tentative)</span>
    </div>
    <div className="month-grid" role="grid">
      {weekdays.map((day) => <span key={day} className="weekday">{day}</span>)}
      {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`}/>)}
      {Array.from({ length: days }, (_, index) => {
        const found = byDay(index + 1);
        return <div key={index} className={found.length ? "day has-events" : "day"}>
          <span>{index + 1}</span>
          <span className="dots">{found.map((item) => <i key={`${item.chitId}-${item.term}`} className={`dot ${item.kind}`}/>)}</span>
        </div>;
      })}
    </div>
    {inMonth.length === 0 ? <p className="assumed">No bids in this month.</p> : <ul className="events">
      {inMonth.map((item) => <li key={`${item.chitId}-${item.term}`}>
        <button onClick={() => onOpen(item.chitId)}>
          <i className={`dot ${item.kind}`}/>
          <span><strong>{displayDate(item.date)}</strong> · {item.title} · Term {item.term} ({money(item.per)})</span>
          <small>{item.text}</small>
        </button>
      </li>)}
    </ul>}
  </section>;
}
