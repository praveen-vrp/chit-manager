export type Bid = {
  id: string;
  chit_id: string;
  term_number: number;
  date: string;
  bid_discount: number | null;
  amount_paid: number;
  /** What members who have not taken the chit paid; unknown without a discount once I have taken it. */
  non_taken_amount: number | null;
  net_in_hand_amount: number | null;
  taken_by: string;
  is_mine: boolean;
  custom_paid: number | null;
  custom_non_taken: number | null;
};

export type ChitTerms = {
  total_terms: number;
  per_time_amount: number;
  start_date: string;
  interval_months: number;
};

export type Chit = ChitTerms & {
  id: string;
  title: string;
  agent_name: string;
  bids: Bid[];
};

const paise = (rupees: number) => Math.round(rupees * 100);

export function totalValue(chit: ChitTerms) {
  return paise(chit.per_time_amount) * chit.total_terms / 100;
}

/** Clamps to the end of shorter months. */
function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const target = month - 1 + months;
  const lastDay = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Calendar date of a term according to the original schedule. */
export function termDate(chit: ChitTerms, term: number) {
  return addMonths(chit.start_date, (term - 1) * chit.interval_months);
}

/** Expected date of an unrecorded term, following on from the latest earlier bid if there is one. */
export function suggestedDate(chit: ChitTerms & { bids: Bid[] }, term: number) {
  let previous: Bid | undefined;
  for (const bid of chit.bids) {
    if (bid.term_number < term && (!previous || bid.term_number > previous.term_number)) previous = bid;
  }
  return previous
    ? addMonths(previous.date, (term - previous.term_number) * chit.interval_months)
    : termDate(chit, term);
}

/** Members who share the discount: everyone except earlier winners and this term's bidder. */
export function sharers(chit: ChitTerms, term: number) {
  return chit.total_terms - term;
}

/** No sharer can be discounted below zero, and the winner's payout cannot go negative. */
export function maxDiscount(chit: ChitTerms, term: number) {
  return paise(chit.per_time_amount) * Math.min(sharers(chit, term), chit.total_terms - 1) / 100;
}

export type BidStatus = { isMine: boolean; tookEarlier: boolean };

export function bidAmounts(chit: ChitTerms, term: number, discount: number | null, { isMine, tookEarlier }: BidStatus) {
  const per = paise(chit.per_time_amount);
  const members = sharers(chit, term);
  const share = members > 0 ? Math.floor(paise(discount ?? 0) / members) : 0;
  return {
    members,
    share: share / 100,
    payable: (isMine ? 0 : tookEarlier ? per : per - share) / 100,
    nonTaken: discount === null ? null : (per - share) / 100,
    netInHand: discount === null ? null : (per * chit.total_terms - paise(discount) - per) / 100,
  };
}

export function myBid(chit: Chit) {
  return chit.bids.find((bid) => bid.is_mine);
}

export function chitSummary(chit: Chit) {
  const mine = myBid(chit);
  const lastTerm = Math.max(0, ...chit.bids.map((bid) => bid.term_number));
  const next = lastTerm < chit.total_terms ? lastTerm + 1 : null;
  // Unrecorded terms before the latest bid count as paid in full.
  let paid = paise(chit.per_time_amount) * (lastTerm - chit.bids.length);
  let saved = 0;
  for (const bid of chit.bids) {
    // I pay nothing in my winning term and it earns no discount.
    if (bid.is_mine) continue;
    paid += paise(bid.amount_paid);
    saved += paise(chit.per_time_amount) - paise(bid.amount_paid);
  }
  return {
    recorded: chit.bids.length,
    lastTerm,
    nextTerm: next,
    nextDate: next === null ? null : suggestedDate(chit, next),
    paid: paid / 100,
    saved: saved / 100,
    taken: !!mine,
    received: mine?.net_in_hand_amount ?? null,
  };
}

const DAYS_PER_MONTH = 30.4375;

function grow(amount: number, from: string, to: string, rate: number) {
  const months = Math.max(0, (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 / DAYS_PER_MONTH);
  return amount * (1 + rate / 100) ** months;
}

/**
 * Payments grown at a monthly interest rate (percent).
 * "Now" runs to the upcoming term (or the last term once the chit is over); "end" runs to the last term,
 * assuming full installments for upcoming terms, or, if not taken yet, that the next term is mine and costs nothing.
 */
export function chitValue(chit: Chit, rate: number, nextDiscount: number | null, receivedRate = rate) {
  const summary = chitSummary(chit);
  const lastDate = suggestedDate(chit, chit.total_terms);
  const nowDate = summary.nextDate ?? lastDate;
  const per = chit.per_time_amount;
  const bids = new Map(chit.bids.map((bid) => [bid.term_number, bid]));
  let now = 0;
  let end = 0;
  let totalPaid = 0;
  for (let term = 1; term <= chit.total_terms; term++) {
    const bid = bids.get(term);
    const recorded = term <= summary.lastTerm;
    const date = bid?.date ?? suggestedDate(chit, term);
    const mineNext = !summary.taken && term === summary.nextTerm;
    const amount = bid ? (bid.is_mine ? 0 : bid.amount_paid) : mineNext ? 0 : per;
    if (recorded) now += grow(amount, date, nowDate, rate);
    end += grow(amount, date, lastDate, rate);
    totalPaid += amount;
  }
  const inHand = summary.nextTerm !== null && !summary.taken && nextDiscount !== null ? totalValue(chit) - nextDiscount - per : null;
  const mine = myBid(chit);
  const payout = mine ? mine.net_in_hand_amount : inHand;
  const payoutDate = mine ? mine.date : summary.nextDate;
  const receivedEnd = payout !== null && payoutDate !== null ? Math.round(grow(payout, payoutDate, lastDate, receivedRate) * 100) / 100 : null;
  const totalPayment = Math.round(totalPaid * 100) / 100;
  return { payout, payoutDate, receivedEnd, totalPaid: totalPayment, netCost: payout === null ? null : Math.round((totalPayment - payout) * 100) / 100, valueNow: Math.round(now * 100) / 100, valueEnd: Math.round(end * 100) / 100, inHand, nowDate, endDate: lastDate };
}

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export function money(value: number) {
  return currency.format(value);
}

export function displayDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`));
}
