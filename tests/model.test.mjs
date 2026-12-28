import assert from "node:assert/strict";
import { test } from "node:test";
import { bidAmounts, chitSummary, maxDiscount, suggestedDate, termDate } from "../src/lib/model.ts";

const chit = { total_terms: 20, per_time_amount: 10000, start_date: "2026-01-31", interval_months: 5 };
const open = { isMine: false, tookEarlier: false };

test("the discount is split only among members who have not taken the chit", () => {
  assert.deepEqual(bidAmounts(chit, 3, 34000, open), { members: 17, share: 2000, payable: 8000, nonTaken: 8000, netInHand: 156000 });
  assert.deepEqual(bidAmounts(chit, 3, null, open), { members: 17, share: 0, payable: 10000, nonTaken: null, netInHand: null });
  assert.equal(bidAmounts(chit, 3, 34000, { isMine: true, tookEarlier: false }).payable, 10000);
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
  const bid = (term_number, amount_paid, is_mine = false) => ({ term_number, amount_paid, is_mine, net_in_hand_amount: 156000, date: "2026-02-10" });
  const summary = chitSummary({ ...chit, bids: [bid(1, 9000), bid(3, 10000, true), bid(4, 10000)] });
  assert.equal(summary.paid, 29000, "Unrecorded term 2 counts as paid in full.");
  assert.equal(summary.saved, 1000);
  assert.equal(summary.received, 156000);
  assert.equal(summary.nextTerm, 5);
  assert.equal(summary.nextDate, "2026-07-10");
});
