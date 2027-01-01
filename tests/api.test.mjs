import assert from "node:assert/strict";
import { test } from "node:test";

const url = process.env.CHIT_TEST_URL;
const password = process.env.CHIT_TEST_PASSWORD;

test("bids are priced by the server and repriced when my winning term changes", {
  skip: !url || !password ? "Configure a throwaway app and database to run this test." : false,
}, async () => {
  let cookie;
  async function request(path, status, method = "GET", body) {
    const headers = new Headers(cookie ? { cookie } : undefined);
    if (body) headers.set("Content-Type", "application/json");
    const response = await fetch(new URL(`/api/${path}`, url), { method, headers, body: body && JSON.stringify(body) });
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return { response, result };
  }
  await request("chits", 401);
  await request("session", 401, "POST", { password: "incorrect" });
  const { response } = await request("session", 200, "POST", { password });
  cookie = response.headers.get("set-cookie").split(";")[0];

  const title = `Sample chit ${Date.now()}`;
  const input = { title, agent_name: "Sample agent", total_terms: 20, per_time_amount: "10000", start_date: "2026-01-15", interval_months: 6 };
  const find = (chits) => chits.find((chit) => chit.title === title);
  const chit = find((await request("chits", 201, "POST", input)).result);
  try {
    const entry = { chit_id: chit.id, term_number: 3, date: "2027-01-15", bid_discount: "34000", taken_by: "Sample member", is_mine: false, custom_paid: null };
    let bids = find((await request("bids", 201, "POST", entry)).result).bids;
    assert.equal(bids[0].amount_paid, 8000);
    assert.equal(bids[0].net_in_hand_amount, 156000);
    await request("bids", 409, "POST", entry);

    const mine = { ...entry, term_number: 2, bid_discount: "18000", taken_by: "Me", is_mine: true };
    bids = find((await request("bids", 201, "POST", mine)).result).bids;
    assert.deepEqual(bids.map((bid) => bid.amount_paid), [0, 10000], "I pay nothing in my winning term and the full amount afterwards.");
    assert.equal(bids[0].net_in_hand_amount, 172000, "My payout is the chit value minus the discount and my installment.");
    await request("bids", 409, "POST", { ...mine, term_number: 5 });
    assert.equal(bids[1].non_taken_amount, 8000, "Others still get the discount on terms after mine.");

    bids = find((await request("bids", 200, "PATCH", { ...entry, id: bids[1].id, custom_non_taken: "7900" })).result).bids;
    assert.deepEqual([bids[1].amount_paid, bids[1].non_taken_amount], [10000, 7900]);

    const blank = { chit_id: chit.id, term_number: 4, date: "2027-07-15", bid_discount: "", taken_by: "", is_mine: false };
    const added = find((await request("bids", 201, "POST", blank)).result).bids[2];
    assert.deepEqual(
      [added.bid_discount, added.taken_by, added.amount_paid, added.non_taken_amount, added.net_in_hand_amount],
      [null, "", 10000, null, null],
    );
    await request("bids", 200, "DELETE", { id: added.id });

    await request("chits", 409, "PATCH", { ...input, id: chit.id, total_terms: 2 });
    bids = find((await request("bids", 200, "DELETE", { id: bids[0].id })).result).bids;
    assert.equal(bids[0].amount_paid, 8000, "Removing my bid restores the discount.");

    bids = find((await request("bids", 200, "PATCH", { ...entry, id: bids[0].id, custom_paid: "8100" })).result).bids;
    assert.equal(bids[0].amount_paid, 8100);
    await request("bids", 409, "PATCH", { ...entry, id: bids[0].id, bid_discount: "180000" });
    await request("bids", 400, "PATCH", { ...entry, id: bids[0].id, date: "2027-02-30" });
  } finally {
    await request("chits", 200, "DELETE", { id: chit.id });
  }
});
