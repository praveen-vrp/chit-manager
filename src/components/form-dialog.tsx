"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { message } from "./api";

type Props = {
  title: string;
  submitLabel: string;
  danger?: boolean;
  onSubmit: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
};

export function FormDialog({ title, submitLabel, danger, onSubmit, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit();
      onClose();
    } catch (error) {
      setError(message(error));
      setBusy(false);
    }
  }

  return <dialog ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <h2>{title}</h2>
      {children}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button>
        <button className={`button ${danger ? "danger" : "primary"}`} disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  </dialog>;
}
