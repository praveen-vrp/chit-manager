"use client";

import { useEffect, useState, type FormEvent } from "react";
import { chitSummary, displayDate, money, totalValue, type Bid, type Chit } from "../lib/model";
import { api, ApiError, message, write } from "./api";
import { BidForm } from "./bid-form";
import { BidCalendar } from "./bid-calendar";
import { ChitDetail } from "./chit-detail";
import { ChitForm } from "./chit-form";
import { FormDialog } from "./form-dialog";

function SignIn({ onLogin }: { onLogin: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("session", write("POST", { password }));
      onLogin();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  return <div className="signin">
    <main className="panel">
      <p className="eyebrow">PRIVATE WORKSPACE</p><h1>Chit Manager</h1>
      <p>Sign in to track your chits and bids.</p>
      <form onSubmit={submit}>
        <label>Workspace password<input required autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)}/></label>
        {error && <p className="alert" role="alert">{error}</p>}
        <button className="button primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  </div>;
}

type Dialog =
  | { kind: "chit"; chit: Chit | null }
  | { kind: "bid"; chit: Chit; term: number }
  | { kind: "delete-chit"; chit: Chit }
  | { kind: "delete-bid"; bid: Bid };

export default function ChitManager() {
  const [chits, setChits] = useState<Chit[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [tab, setTab] = useState<"chits" | "calendar">("chits");
  const chit = chits?.find(({ id }) => id === selected);

  useEffect(() => {
    const controller = new AbortController();
    api<Chit[]>("chits", { signal: controller.signal }).then(setChits).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) setLocked(true);
      else setError(message(error));
    });
    return () => controller.abort();
  }, [attempt]);

  function reload() {
    setLocked(false);
    setError("");
    setAttempt((count) => count + 1);
  }

  function lock() {
    setLocked(true);
    setChits(null);
    setDialog(null);
  }

  async function save(path: "chits" | "bids", method: "POST" | "PATCH" | "DELETE", body: object) {
    try {
      setChits(await api<Chit[]>(path, { ...write("POST", body), method }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) lock();
      // Another device may have changed the data; show the latest behind the error.
      else if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        setAttempt((count) => count + 1);
      }
      throw error;
    }
  }

  async function signOut() {
    try {
      await api("session", { method: "DELETE" });
      lock();
    } catch (error) {
      setError(message(error));
    }
  }

  if (locked) return <SignIn onLogin={reload}/>;
  if (!chits) {
    return <div className="signin"><main className="panel">
      {error ? <><p className="alert" role="alert">{error}</p><button className="button primary" onClick={reload}>Try again</button></>
        : <p>Loading your chits…</p>}
    </main></div>;
  }

  const summaries = chits.map((item) => ({ chit: item, ...chitSummary(item) }));
  const paid = summaries.reduce((sum, item) => sum + item.paid, 0);
  const received = summaries.reduce((sum, item) => sum + (item.received ?? 0), 0);
  const close = () => setDialog(null);

  return <div className="app">
    <nav className="topbar">
      <button className="brand" onClick={() => setSelected(null)}><img src="/icon.svg" alt="" width={36} height={36}/>Chit Manager</button>
      <button className="button secondary" onClick={signOut}>Sign out</button>
    </nav>
    <main className="content">
      {error && <p className="alert" role="alert">{error}</p>}
      {chit ? <ChitDetail
        chit={chit}
        onBack={() => setSelected(null)}
        onEdit={() => setDialog({ kind: "chit", chit })}
        onDelete={() => setDialog({ kind: "delete-chit", chit })}
        onBid={(term) => setDialog({ kind: "bid", chit, term })}
        onDeleteBid={(bid) => setDialog({ kind: "delete-bid", bid })}
      /> : <>
        <header className="page-head">
          <div><p className="eyebrow">OVERVIEW</p><h1>Your chits</h1></div>
          <button className="button primary" onClick={() => setDialog({ kind: "chit", chit: null })}>+ New chit</button>
        </header>
        <section className="stats" aria-label="All chits summary">
          <div className="stat"><span>Total paid</span><strong>{money(paid)}</strong></div>
          <div className="stat"><span>Total received</span><strong>{money(received)}</strong></div>
        </section>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "chits"} onClick={() => setTab("chits")}>Chits</button>
          <button role="tab" aria-selected={tab === "calendar"} onClick={() => setTab("calendar")}>Calendar</button>
        </div>
        {tab === "calendar" && <BidCalendar chits={chits} onOpen={setSelected}/>}
        {tab === "chits" && chits.length === 0 && <p className="panel">No chits yet. Add your first one to start tracking bids.</p>}
        {tab === "chits" && <ul className="cards">
          {summaries.map((item) => <li key={item.chit.id}>
            <button className="panel card" onClick={() => setSelected(item.chit.id)}>
              <span className="eyebrow">{item.chit.agent_name}</span>
              <strong>{item.chit.title}</strong>
              <span>{money(totalValue(item.chit))} · {money(item.chit.per_time_amount)} per term</span>
              <progress max={item.chit.total_terms} value={item.recorded} aria-label="Terms recorded"/>
              <small>{item.recorded} of {item.chit.total_terms} terms recorded</small>
              <small>{item.nextDate ? `Term ${item.nextTerm}: ${displayDate(item.nextDate)}` : "All terms completed"}</small>
              <span className="tag">{!item.taken ? "Not taken yet" : item.received === null ? "Taken" : `Taken · received ${money(item.received)}`}</span>
            </button>
          </li>)}
        </ul>}
      </>}
    </main>

    {dialog?.kind === "chit" && <ChitForm chit={dialog.chit} onClose={close} onSave={(values) =>
      save("chits", dialog.chit ? "PATCH" : "POST", { ...values, id: dialog.chit?.id })
    }/>}
    {dialog?.kind === "bid" && (() => {
      const bid = dialog.chit.bids.find(({ term_number }) => term_number === dialog.term);
      return <BidForm chit={dialog.chit} term={dialog.term} bid={bid} onClose={close} onSave={(values) =>
        save("bids", bid ? "PATCH" : "POST", { ...values, id: bid?.id, chit_id: dialog.chit.id })
      }/>;
    })()}
    {dialog?.kind === "delete-chit" && <FormDialog title="Delete chit?" submitLabel="Delete" danger onClose={close} onSubmit={async () => {
      await save("chits", "DELETE", { id: dialog.chit.id });
      setSelected(null);
    }}>
      <p>{dialog.chit.title} and all its bids will be permanently deleted.</p>
    </FormDialog>}
    {dialog?.kind === "delete-bid" && <FormDialog title="Delete bid?" submitLabel="Delete" danger onClose={close} onSubmit={() =>
      save("bids", "DELETE", { id: dialog.bid.id })
    }>
      <p>The term {dialog.bid.term_number} bid will be removed.</p>
    </FormDialog>}
  </div>;
}
