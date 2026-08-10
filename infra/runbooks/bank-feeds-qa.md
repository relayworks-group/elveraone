# Bank feeds — manual QA

Covers EPIC 6 (Banking and Reconciliation) end to end against the **Basiq sandbox**. The automated suites cover the ledger arithmetic; this checklist covers what they cannot — a real consent redirect, a real provider payload, and the "is the token actually encrypted on disk" question.

Run it before any release that touches `modules/banking`, `modules/reconciliation`, `integrations/basiq`, or the posting service.

## Prerequisites

```bash
docker compose -f infra/docker-compose.yml up -d      # mysql 8 + redis 7
npm run migrate -w apps/api
```

In `apps/api/.env`:

```
BASIQ_API_KEY=<sandbox key from the Basiq dashboard>
MASTER_ENCRYPTION_KEY=<openssl rand -hex 32>
```

Validate the key before going further — a mangled paste is the most common failure, and Basiq reports it as a **404**, not a 401:

```bash
cd apps/api && node scripts/check-basiq-key.mjs
```

Then, in the **Basiq dashboard → Applications → your application**, set the redirect to:

```
http://localhost:5173/banking?tab=accounts&connect=return
```

This is configured per application, **not** sent per request. Miss it and consent succeeds but the merchant never comes back, leaving the connection stuck on `pending`.

Then two processes — **both are required**. The API enqueues syncs; only the worker runs them.

```bash
npm run dev                 # api + web
npm run dev:worker -w apps/api
```

---

## 1. Connect (6.3 / 6.4)

1. Settings → Banking → **Connect with Basiq**. You should be redirected to a `consent.basiq.io` URL.
2. Complete the sandbox consent with a Basiq test institution.
3. You land back on `/banking?tab=accounts`.
   - [ ] The connected accounts are listed with an institution name and a masked number (`••••4321`, never the full number).
   - [ ] The `connect` query parameter has been stripped from the URL, and `tab=accounts` survives.
   - [ ] The connection shows as **Active**.

**The double-finalise check.** Copy the return URL, reload the page, then paste it back in and hit enter.

- [ ] Still exactly **one** row in `basiq_connections` and the same number of `bank_accounts`.

React 18 StrictMode double-invokes effects in dev, and `connect-finalise` is not idempotent at the HTTP layer. A second connection row here means the `useRef` guard in `BankAccountsTab` has regressed.

## 2. Initial import (6.5)

1. Watch the worker log for `Bank feed synced`.
2. Go to **Reconcile**.
   - [ ] Roughly 90 days of transactions are listed, newest first.
   - [ ] Money in renders `+$1,250.00` in green; money out renders `−$84.50`. **If every sign is inverted, the provider mapper is wrong** — that is the single most damaging silent bug in this epic.
   - [ ] Each row shows its bank account when the account filter is "All".

## 3. Dedup (6.5)

Trigger a second sync — Bank accounts → **Sync now**, or:

```bash
curl -X POST localhost:3000/v1/banking/sync -H "X-Workspace-Id: <ws>" \
     -H 'Content-Type: application/json' -d '{}' --cookie-jar /dev/null
```

- [ ] The worker logs `imported: 0`.
- [ ] The transaction count in the UI is unchanged.

Any growth means the `(bank_account_id, external_id)` unique index is not doing its job — check that the mapper is producing a stable `external_id`.

## 4. Token at rest (6.2 acceptance criteria)

```sql
SELECT status, token_last4, LEFT(token_encrypted, 12) FROM basiq_connections;
```

- [ ] `token_encrypted` starts with `v1.` and is not readable text.
- [ ] `token_last4` holds only the last 4 characters.

```bash
grep -ri "$BASIQ_TOKEN" /path/to/api.log /path/to/worker.log
```

- [ ] No hit. Also grep the logs for `consent.basiq.io` — the consent URL embeds a single-use credential and is redaction-listed for that reason.

- [ ] `GET /v1/banking/connections` returns `has_token: true` and `token_masked`, and **no** `token_encrypted` field.

## 5. Reconcile to an account (6.8)

1. Pick a money-out line, choose an expense account (e.g. `5100 Operating Expenses`), click **Match**.
   - [ ] The row moves to Reconciled.
2. Reports → Trial balance.
   - [ ] Still balanced.
   - [ ] The expense account moved by the ex-GST amount, and `2310 GST Paid` by the GST portion. For a $110 line that is $100 and $10.
3. Reports → BAS.
   - [ ] The input credit increased by the GST portion.
4. Now match a line to a **balance-sheet** account (e.g. a loan account).
   - [ ] **No** GST was split. GST only comes out of profit-and-loss lines; a transfer or loan repayment carries none.

## 6. Reconcile to an invoice (6.8)

1. Create and approve an invoice for an amount matching a money-in line.
2. Match the line to that invoice.
   - [ ] The invoice flips to **Paid**.
   - [ ] Accounts Receivable nets to zero (on accrual).
   - [ ] Exactly **one** `invoice_payment` journal exists, and **no** `bank_reconciliation` journal:
     ```sql
     SELECT source_type, COUNT(*) FROM journals WHERE workspace_id = '<ws>' GROUP BY source_type;
     ```
3. Try to unmatch it.
   - [ ] Refused with a message pointing at the invoice payment. This is deliberate — reversing an `InvoicePayment` is invoice-domain work, and half-reversing it would corrupt AR.

## 7. Reconcile to an expense (6.8)

Record an expense paid from the same bank account, then match the corresponding money-out line.

- [ ] The total journal count for the workspace is **unchanged**.
- [ ] `2310 GST Paid` is unchanged.

The expense already posted its own journal when it was recorded. A second journal here would double-count the cost and double-claim the GST on the BAS. The match is a link, not a posting.

Then repeat with an expense whose funding account is **Accounts Payable** (an unpaid bill):

- [ ] A `bank_reconciliation` journal appears: DR Accounts Payable / CR bank.
- [ ] Accounts Payable nets to zero; GST Paid is still unchanged.

## 8. Rules (6.9)

1. Rules → **New rule**: description contains a string that appears in several lines, action = an expense account, **auto-apply off**.
2. **Apply now**.
   - [ ] The toast reports `N suggested`, and those rows show a suggestion chip.
   - [ ] Nothing was posted to the ledger.
3. Edit the rule, turn **auto-apply on**, apply again.
   - [ ] Matching rows move to Reconciled and journals appear.
   - [ ] `posted_by_user_id` is `NULL` on those journals — they were posted unattended.
4. Create a second rule with the same priority.
   - [ ] Applying repeatedly always picks the same rule. Ties break on `id`, so the older rule wins every time; if this flips between runs, the evaluation index has lost its trailing `id` column.

## 9. Unmatch and re-match

1. Unmatch an account-matched line.
   - [ ] It returns to the feed, and its journal and entries are gone.
   - [ ] Trial balance is still balanced.
2. Re-match it to a different account.
   - [ ] The new account moved; the old one did not.

## 10. Ignore

- [ ] Ignoring an unmatched line moves it to Ignored and it can be restored.
- [ ] Ignoring a **reconciled** line is refused.

## 11. Sidebar badge

- [ ] The Banking badge shows the real unmatched count (within ~60s — it polls).
- [ ] It disappears when everything is reconciled, rather than showing `0`.

## 12. Plaid stays off

With `PLAID_ENABLED` unset or `false`:

- [ ] No Plaid card appears on the Bank accounts tab.
- [ ] `POST /v1/banking/plaid/connect-init` returns `503 plaid_disabled`.

## 13. Disconnect

- [ ] Disconnecting sets the connection to `revoked` and nulls `token_encrypted`.
- [ ] The bank accounts remain, deactivated — their imported transactions and journals must stay intact for the audit trail.

---

## Troubleshooting

| Symptom | Cause |
|---|---|
| Transactions never appear | The worker is not running. `npm run dev:worker -w apps/api`. |
| `503 basiq_not_configured` | `BASIQ_API_KEY` is unset in `apps/api/.env`. |
| Every re-sync duplicates rows | The mapper is not producing a stable `external_id`. |
| All signs inverted | Provider sign convention. Basiq: negative = money out. Plaid: **positive** = money out and must be negated. |
| Connection stuck on `error` | Read `error_message` on the connection row. Retryable failures (429, 5xx) clear on the next sweep; `revoked` needs the merchant to re-consent. |
| Sweep never fires | `BANK_SYNC_CRON=off`, or the worker was never restarted after the config changed. |
