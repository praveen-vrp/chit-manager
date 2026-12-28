import "server-only";
import { HttpError } from "./http";

function label(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > 80) {
    throw new HttpError(400, `${field} must be between 1 and 80 characters.`);
  }
  return value.trim();
}

function integer(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${field} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

function amount(value: unknown, field: string) {
  if (typeof value !== "string" || !/^\d{1,9}(\.\d{1,2})?$/.test(value)) {
    throw new HttpError(400, `${field} must be a rupee amount with up to two decimal places.`);
  }
  return Number(value);
}

function day(value: unknown, field: string) {
  if (typeof value === "string" && /^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isFinite(+date) && date.toISOString().slice(0, 10) === value) return value;
  }
  throw new HttpError(400, `${field} must be a valid date.`);
}

function optionalAmount(value: unknown, field: string) {
  return value === null || value === undefined || value === "" ? null : amount(value, field);
}

export function recordId(value: unknown) {
  if (typeof value !== "string" || !/^[1-9]\d{0,17}$/.test(value)) throw new HttpError(400, "Choose a valid record.");
  return value;
}

export function chitInput(body: Record<string, unknown>) {
  const per_time_amount = amount(body.per_time_amount, "Amount per term");
  if (per_time_amount <= 0) throw new HttpError(400, "Amount per term must be above ₹0.");
  return {
    title: label(body.title, "Title"),
    agent_name: label(body.agent_name, "Agent name"),
    total_terms: integer(body.total_terms, "Total terms", 2, 200),
    per_time_amount,
    start_date: day(body.start_date, "Start date"),
    interval_months: integer(body.interval_months, "Months between terms", 1, 60),
  };
}

export function bidInput(body: Record<string, unknown>) {
  if (typeof body.is_mine !== "boolean") throw new HttpError(400, "Say whether you took this chit.");
  const takenBy = body.taken_by ?? "";
  if (typeof takenBy !== "string" || takenBy.trim().length > 80) {
    throw new HttpError(400, "Taken by must be at most 80 characters.");
  }
  return {
    term_number: integer(body.term_number, "Term", 1, 200),
    date: day(body.date, "Bid date"),
    bid_discount: optionalAmount(body.bid_discount, "Bid discount"),
    taken_by: takenBy.trim(),
    is_mine: body.is_mine,
    custom_paid: body.is_mine ? null : optionalAmount(body.custom_paid, "Amount paid"),
    custom_non_taken: body.is_mine ? null : optionalAmount(body.custom_non_taken, "Amount paid by others"),
  };
}
