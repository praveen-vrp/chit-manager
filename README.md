# Chit Manager

A private, responsive tracker for chits and their bids. It follows the same setup as Expense Manager: Next.js, Supabase PostgreSQL, one workspace password, and Vercel hosting. It assumes you hold one share in each chit and the agent takes no commission.

## Run locally

1. Use Node.js 24 or Node.js 22.18+ and run `npm ci`.
2. Copy [`.env.example`](.env.example) to `.env.local`. Set `POSTGRES_URL` to a PostgreSQL connection string and `APP_PASSWORD` to a unique password of at least 8 characters.
3. Run `npm run dev`, open <http://localhost:3000>, and sign in.

## Deploy on Vercel

1. Import the repository as a Next.js project. Use Node.js 22 or 24.
2. Under **Settings → Environment Variables**, set `POSTGRES_URL` and `APP_PASSWORD`. Use the Supabase **transaction pooler** connection string (usually port `6543`) with `sslmode=require`. The database role must be able to create tables.
3. Deploy and sign in. The first load creates the missing tables. No Supabase API keys are needed.

Do not commit `.env.local`. Changing `APP_PASSWORD` signs out existing sessions.

## How amounts are calculated

With `T` total terms and `P` amount per term, the chit value is `T × P`. Each term has one winner who bids a discount `D`. The suggested date for a new term is the latest earlier bid's date plus the interval (multiplied by the number of terms in between). With no earlier bid, it is `(n − 1) × interval` months after the start date.

| Who | Pays for term `n` |
| --- | --- |
| Members who have not taken the chit | `P − D ÷ (T − n)` |
| This term's winner and earlier winners | `P` |

The winner's net in hand is `T × P − D − P`: your own installment is deducted from the payout, so you pay `0` separately in the term you win. The last term has nobody left to share with, so its discount is `0`. Shares are rounded down to the paisa; if the agent collects a rounded figure, enter it as the actual amount paid.

For terms after you took the chit, the bid form also takes the amount paid by members who have not taken it, stored separately from your own full payment. Bid discount and **Taken by** are optional. Without a discount you are counted as paying `P`, and the winner's net in hand stays blank.

Example: 20 terms of ₹10,000 and a ₹34,000 discount in term 3. The 17 remaining members pay ₹8,000 each and the winner receives ₹1,56,000.

Mark **I am taking this chit** on your winning term. All stored amounts for that chit are recalculated whenever a bid or the chit changes, so later terms switch to the full amount automatically.

## Data

An unrecorded term before the latest recorded bid counts as paid in full (`P`) in your totals, with no discount earned. The next term is the one after the latest bid. Record your own winning term even if it is in the past, so it is not counted as an ordinary payment.

Both tables are created if missing, with Row-Level Security enabled and no browser-access policies.

- `public.chits`: `id`, `title`, `agent_name`, `total_terms`, `per_time_amount`, `start_date`, `interval_months`, `created_at`, `updated_at`.
- `public.bids`: `id`, `chit_id`, `term_number`, `date`, `bid_discount`, `amount_paid`, `non_taken_amount`, `net_in_hand_amount`, `taken_by`, `is_mine`, `custom_paid`, `custom_non_taken`, `created_at`, `updated_at`. Deleting a chit deletes its bids.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

For the API test, run the app against a **throwaway database** and set `CHIT_TEST_URL` and `CHIT_TEST_PASSWORD` before `npm test`.
