# Rotating secrets

Quick playbook for the credentials that live in `/etc/elvera/{prod,staging}.env`. Rotate one secret at a time so a mistake only breaks one thing.

## When to rotate immediately

- A secret has been pasted into chat, email, or a screenshot.
- A team member with access has left.
- A dependency advisory mentions the secret type.
- Any sign of unauthorised access in Sentry / logs.

## General flow

1. Generate the new value into your secrets manager (never on the host directly via `echo`).
2. SSH to the host. Edit `/etc/elvera/<env>.env` as the `elvera` user.
3. `sudo systemctl restart elvera-api-<env>`.
4. `curl -sf https://<host>/health` → `200`.
5. Revoke the old value at its source.

## DB password (per-env DB user)

```bash
# On the host
sudo -u elvera nano /etc/elvera/prod.env    # update DB_PASSWORD
sudo systemctl restart elvera-api-prod
curl -sf https://app.elveraone.com/health | jq .
```

In the DO MySQL panel, run:

```sql
ALTER USER 'elvera_prod_app'@'%' IDENTIFIED BY '<new-password>';
FLUSH PRIVILEGES;
```

Verify the new password works **before** restarting the API:

```bash
mysql -h db-mysql-syd1-XXXX.l.db.ondigitalocean.com -P 25060 \
      -u elvera_prod_app -p elvera_prod -e 'SELECT 1'
```

> **Do not** rotate `doadmin`'s password as part of normal operations. The app users (`elvera_prod_app`, `elvera_staging_app`) are what's loaded into env files; `doadmin` is for one-off admin tasks from your laptop.

## Redis password

1. Edit `/etc/redis/redis.conf`, change `requirepass`.
2. `sudo systemctl restart redis-server` — this drops all open Redis connections. The API will reconnect on next request, but **active user sessions stored in Redis are flushed if you also `FLUSHDB`**. Don't `FLUSHDB` unless you want everyone to be logged out.
3. Update `REDIS_PASSWORD` in both `/etc/elvera/prod.env` and `/etc/elvera/staging.env`.
4. Restart both API units.

## JWT secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`)

Rotating these invalidates **every** access and refresh token immediately — all users have to log in again. Schedule, don't surprise:

```bash
openssl rand -base64 48   # generate new value
# update /etc/elvera/<env>.env
sudo systemctl restart elvera-api-<env>
```

## Cookie secret (`COOKIE_SECRET`)

Rotating invalidates all signed cookies — same effect as JWT rotation (forces re-login). Same procedure.

## Master encryption key (`MASTER_ENCRYPTION_KEY`)

⚠️ **High risk.** This key derives the per-workspace data-encryption keys protecting `staff_members.tfn_encrypted`, `staff_members.bank_*_encrypted`, `basiq_connections.token_encrypted` and `plaid_connections.access_token_encrypted`. Get it wrong and those columns become unreadable.

Take a verified database backup first. Do not rotate casually — open an ADR.

The code supports zero-downtime rotation: writes always use `MASTER_ENCRYPTION_KEY`, reads try it and fall back to `MASTER_ENCRYPTION_KEY_PREVIOUS`. Because GCM authenticates, a wrong key can only fail — it can never return plausible garbage.

1. **Generate** the new key: `openssl rand -hex 32`.
2. **Dual-key window.** In the env file set `MASTER_ENCRYPTION_KEY=<new>` and `MASTER_ENCRYPTION_KEY_PREVIOUS=<old>`. Restart **both** the API and the worker (`elvera-api-*`, `elvera-worker-*`) — the worker decrypts bank tokens on the sync path and will fail on its own if you forget it.
3. **Verify reads still work** before touching any data. Load a staff member with a TFN hint and a bank connection in the admin UI; both should render their masked values.
4. **Backfill:**
   ```bash
   cd apps/api && NODE_ENV=<env> node scripts/reencrypt-columns.mjs
   ```
   It prints `N rows migrated` and exits non-zero if any row was unreadable under *both* keys. Investigate before continuing — those rows will be lost at step 5.
5. **Close the window.** Unset `MASTER_ENCRYPTION_KEY_PREVIOUS`, restart the API and worker again, and re-run the step-3 spot check. The old key can now be destroyed.

If step 4 reports failures, put the old key back in `MASTER_ENCRYPTION_KEY` and remove `MASTER_ENCRYPTION_KEY_PREVIOUS` to return to the pre-rotation state; the backfill is idempotent, so nothing is half-migrated in a way a re-run cannot fix.

Adding a new encrypted column? Add it to `TARGETS` in `apps/api/scripts/reencrypt-columns.mjs`, or the next rotation will strand it.

## Basiq / Plaid access tokens

These are provider credentials for a merchant's real bank connection, so a leak is a customer-notifiable event, not just an ops chore.

1. Revoke at the provider — Basiq: delete the user via the dashboard or `DELETE /users/:id`; Plaid: `/item/remove`.
2. Mark the connection dead so the sync worker stops trying and the UI prompts a reconnect:
   ```sql
   UPDATE basiq_connections SET status = 'revoked', token_encrypted = NULL WHERE workspace_id = '<ws>';
   ```
3. The merchant re-consents through Settings → Banking → Connect. Imported transactions and their journals are untouched by this — only the feed stops.

Rotating `BASIQ_API_KEY` itself (the platform credential, not a merchant token) is covered below and does **not** require merchants to re-consent.

## Stripe + SendGrid + Basiq API keys

Generated and revoked at the provider. After replacing in the env file, restart the API and replay a known webhook (Stripe CLI: `stripe trigger payment_intent.succeeded`) to confirm the new key works.

## SSH key for GitHub Actions deploys

1. On a workstation: `ssh-keygen -t ed25519 -f elvera-deploy -C "github-actions-deploy"`.
2. Append `elvera-deploy.pub` to `~elvera/.ssh/authorized_keys` on the host.
3. Paste `elvera-deploy` (private) into the repo's **GitHub Actions Secrets** as `DEPLOY_SSH_KEY`.
4. Remove the old public key from `authorized_keys`.
5. Run the deploy workflow to confirm it still works.

## Audit checklist after any rotation

- [ ] Old credential removed from secrets manager.
- [ ] Old credential removed from `/etc/elvera/*.env` on the host.
- [ ] CI logs and Sentry breadcrumbs do not contain the old value.
- [ ] `/health` returns `200` for both envs.
- [ ] One protected API call succeeds end-to-end (`curl` with a fresh login).
