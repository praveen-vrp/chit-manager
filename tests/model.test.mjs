import assert from "node:assert/strict";
import { test } from "node:test";
import { bidAmounts, chitSummary, maxDiscount, termDate } from "../src/lib/model.ts";

const chit = { total_terms: 20, per_time_amount: 10000, start_date: "2026-01-31", interval_months: 5 };
const open = { isMine: false, tookEarlier: false };

test("the discount is split only among members who have not taken the chit", () => {
  assert.deepEqual(bidAmounts(chit, 3, 34000, open), { members: 17, share: 2000, payable: 8000, netInHand: 156000 });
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

test("the summary does not count my winning installment as paid out of pocket", () => {
  const bid = (term_number, amount_paid, is_mine = false) => ({ term_number, amount_paid, is_mine, net_in_hand_amount: 156000 });
  const summary = chitSummary({ ...chit, bids: [bid(1, 9000), bid(3, 10000, true), bid(4, 10000)] });
  assert.equal(summary.paid, 19000);
  assert.equal(summary.saved, 1000);
  assert.equal(summary.received, 156000);
  assert.equal(summary.nextTerm, 2);
});
