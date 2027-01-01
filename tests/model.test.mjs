import assert from "node:assert/strict";
import { test } from "node:test";
import { bidAmounts, chitSummary, chitValue, maxDiscount, suggestedDate, termDate } from "../src/lib/model.ts";

const chit = { total_terms: 20, per_time_amount: 10000, start_date: "2026-01-31", interval_months: 5 };
const open = { isMine: false, tookEarlier: false };

test("the discount is split only among members who have not taken the chit", () => {
  assert.deepEqual(bidAmounts(chit, 3, 34000, open), { members: 17, share: 2000, payable: 8000, nonTaken: 8000, netInHand: 156000 });
  assert.deepEqual(bidAmounts(chit, 3, null, open), { members: 17, share: 0, payable: 10000, nonTaken: null, netInHand: null });
  assert.equal(bidAmounts(chit, 3, 34000, { isMine: true, tookEarlier: false }).payable, 0);
  assert.equal(bidAmounts(chit, 3, 34000, { isMine: false, tookEarlier: true }).payable, 10000);
});

test("uneven shares round down to the paisa and the last term has no one to share with", () => {
  assert.equal(bidAmounts(chit, 1, 1000, open).share, 52.63);
  assert.equal(maxDiscount(chit, 20), 0);
  assert.equal(bidAmounts(chit, 20, 0, open).payable, 10000);
  assert.equal(maxDiscount(chit, 1), 190000);
  assert.equal(maxDiscount(chit, 19), 10000);
});

test("terms repeat every interval and clamp to shorter months", () => {
  assert.equal(termDate(chit, 1), "2026-01-31");
  assert.equal(termDate(chit, 2), "2026-06-30");
  assert.equal(termDate(chit, 4), "2027-04-30");
});

test("suggested dates follow the latest earlier bid, or the schedule without one", () => {
  const bids = [{ term_number: 4, date: "2027-06-10" }, { term_number: 2, date: "2026-07-05" }];
  assert.equal(suggestedDate({ ...chit, bids }, 1), "2026-01-31");
  assert.equal(suggestedDate({ ...chit, bids }, 3), "2026-12-05");
  assert.equal(suggestedDate({ ...chit, bids }, 6), "2028-04-10");
});

test("the summary does not count my winning installment as paid out of pocket", () => {
  const bid = (term_number, amount_paid, is_mine = false) => ({ term_number, amount_paid, is_mine, net_in_hand_amount: 172000, date: "2026-02-10" });
  const summary = chitSummary({ ...chit, bids: [bid(1, 9000), bid(3, 0, true), bid(4, 10000)] });
  assert.equal(summary.paid, 29000, "Unrecorded term 2 counts as paid in full.");
  assert.equal(summary.saved, 1000);
  assert.equal(summary.received, 172000);
  assert.equal(summary.nextTerm, 5);
  assert.equal(summary.nextDate, "2026-07-10");
});

test("interest values grow payments monthly and treat the next term as free when not taken", () => {
  const small = { total_terms: 3, per_time_amount: 1000, start_date: "2026-01-01", interval_months: 1 };
  const bid = { term_number: 1, date: "2026-01-01", amount_paid: 1000, is_mine: false, net_in_hand_amount: null };
  const open = chitValue({ ...small, bids: [bid] }, 0, 500);
  assert.equal(open.valueNow, 1000);
  assert.equal(open.valueEnd, 2000, "Term 2 is mine and free; term 3 is a full payment.");
  assert.equal(open.inHand, 1500);
  assert.deepEqual([open.totalPaid, open.netCost], [2000, 500], "Payments 1000 + 0 + 1000, less the 1500 payout.");
  const grown = chitValue({ ...small, bids: [bid] }, 10, null);
  assert.equal(grown.valueNow, Math.round(1000 * 1.1 ** (31 / 30.4375) * 100) / 100);
  assert.equal(open.receivedEnd, 1500, "Next term payout of 1500 at 0% interest.");
  const compounded = chitValue({ ...small, bids: [bid] }, 0, 500, 10);
  assert.equal(compounded.receivedEnd, Math.round(1500 * 1.1 ** (28 / 30.4375) * 100) / 100);
  const taken = chitValue({ ...small, bids: [bid, { ...bid, term_number: 2, date: "2026-02-01", is_mine: true }] }, 0, null);
  assert.equal(taken.valueEnd, 2000, "Upcoming term is a full installment once taken.");
});
