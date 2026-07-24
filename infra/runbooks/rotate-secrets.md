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

⚠️ **High risk.** This key derives per-workspace data-encryption keys. Rotating it without re-encrypting existing ciphertext makes encrypted columns (bank tokens, TFNs) unreadable.

Procedure:

1. Add a migration that introduces `MASTER_ENCRYPTION_KEY_NEXT` and dual-decrypts: try new key, fall back to old.
2. Backfill: re-encrypt all rows with the new key.
3. Drop the old key after a verified backup.

Do **not** rotate this casually. Open an ADR and a backup-restore drill before doing it.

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
