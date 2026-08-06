# First deploy — host setup

One-time bootstrap for the single hosting server that serves `elveraone.com`, `app.elveraone.com`, and `staging.elveraone.com`. Run as a sudoer on a fresh Ubuntu 22.04 LTS host. Replace `<HOST_IP>` with the server's public IP in DNS.

## 0. DNS

Point all three records to the host:

| Record                  | Type | Value       |
| ----------------------- | ---- | ----------- |
| `elveraone.com`         | A    | `<HOST_IP>` |
| `www.elveraone.com`     | A    | `<HOST_IP>` |
| `app.elveraone.com`     | A    | `<HOST_IP>` |
| `staging.elveraone.com` | A    | `<HOST_IP>` |

Verify before continuing: `dig +short app.elveraone.com` returns `<HOST_IP>`.

## 1. System packages

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl ca-certificates gnupg lsb-release ufw fail2ban rsync \
                    nginx certbot python3-certbot-nginx redis-server
```

Node 20 LTS via NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node --version   # → v20.x
```

## 2. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow "Nginx Full"
sudo ufw --force enable
```

## 3. Service user + directories

```bash
sudo useradd --system --create-home --shell /bin/bash elvera
sudo mkdir -p /var/www/elvera/{prod,staging}/{api,web,packages}
sudo chown -R elvera:elvera /var/www/elvera
sudo mkdir -p /etc/elvera && sudo chmod 750 /etc/elvera
```

## 4. Redis — bind localhost, require password

Edit `/etc/redis/redis.conf`:

```
bind 127.0.0.1 ::1
protected-mode yes
requirepass <generate with: openssl rand -base64 32>
```

```bash
sudo systemctl restart redis-server
sudo systemctl enable redis-server
```

Use Redis logical DBs: prod = `0`, staging = `1` (set `REDIS_DB` in each env file).

## 5. MySQL (DigitalOcean managed cluster — already exists)

In the DO panel:

1. **Rotate the `doadmin` password.** Any prior value that has been shared in chat, email, or commits is considered compromised.
2. Add the host's public IP to the cluster's "Trusted Sources".
3. Create databases + users (run from `mysql -h db-... -P 25060 -u doadmin -p`):

```sql
CREATE DATABASE elvera_prod    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE elvera_staging CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'elvera_prod_app'@'%'    IDENTIFIED BY '<generate>';
CREATE USER 'elvera_staging_app'@'%' IDENTIFIED BY '<generate>';

GRANT ALL PRIVILEGES ON elvera_prod.*    TO 'elvera_prod_app'@'%';
GRANT ALL PRIVILEGES ON elvera_staging.* TO 'elvera_staging_app'@'%';
FLUSH PRIVILEGES;
```

Store the generated passwords in your secrets manager, not in this repo.

## 6. Environment files on the host

Drop two files. **These are the only place the real secrets live on disk.**

```bash
sudo install -d -o elvera -g elvera -m 750 /etc/elvera
sudo -u elvera nano /etc/elvera/prod.env
sudo -u elvera nano /etc/elvera/staging.env
sudo chmod 600 /etc/elvera/*.env
```

Use `apps/api/.env.example` as the template. Required keys per env:

- `NODE_ENV=production` (or `staging`)
- `API_PORT=3000` (prod) or `3001` (staging)
- `DB_HOST=db-mysql-syd1-XXXX.l.db.ondigitalocean.com`, `DB_PORT=25060`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (per env)
- `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`
- `REDIS_HOST=127.0.0.1`, `REDIS_PORT=6379`, `REDIS_PASSWORD=<step 4>`, `REDIS_DB=0` (prod) / `1` (staging)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `MASTER_ENCRYPTION_KEY` — all freshly generated, distinct per env
- `CORS_ALLOWLIST=https://app.elveraone.com,https://elveraone.com` (prod) / `https://staging.elveraone.com` (staging)
- `EMAIL_API_KEY=<SendGrid key, mail-send scope only>`, `EMAIL_PROVIDER=sendgrid`, `EMAIL_FROM=noreply@elveraone.com`
- `SENTRY_DSN`, `SENTRY_ENVIRONMENT=production` / `staging`
- `BASIQ_API_KEY=<production key>`, `BASIQ_API_URL=https://au-api.basiq.io` — bank feeds (EPIC 6). Omit and the connect endpoints return `503 basiq_not_configured`; nothing else breaks.

⚠️ **`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET` and `DB_PASSWORD` all fall back to hard-coded development values if unset** (`dev-access-secret`, and so on — see `apps/api/src/lib/config.js`). A production host missing them will boot happily and serve traffic with forgeable sessions. Verify after every env change:

```bash
sudo grep -cE '^(JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|COOKIE_SECRET|MASTER_ENCRYPTION_KEY|DB_PASSWORD)=.+' /etc/elvera/prod.env
# must print 5
```

`MASTER_ENCRYPTION_KEY` is the safe one — it has no fallback and throws `encryption_key_missing` on first use rather than degrading silently.

**The API and the worker read the same `/etc/elvera/<env>.env`, which is what makes bank feeds work.** The worker decrypts provider tokens on the sync path, so if the two ever diverge on `MASTER_ENCRYPTION_KEY` every sync fails GCM authentication. Keep them on one file — never duplicate it per unit.

Optional, all with working defaults — set only to override:

| Key | Default | Set it when |
|---|---|---|
| `PLAID_ENABLED` | `false` | Onboarding non-AU merchants. Then `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=production`, `PLAID_API_URL=https://production.plaid.com` become required too |
| `BANK_INITIAL_SYNC_DAYS` | `90` | A different first-import window |
| `BANK_SYNC_OVERLAP_DAYS` | `3` | Your institutions post settlement later than 3 days |
| `BANK_SYNC_CRON` | `0 */6 * * *` | Re-pacing the sweep, or `off` to disable it |
| `MASTER_ENCRYPTION_KEY_PREVIOUS` | empty | **Only** during a key rotation — see `rotate-secrets.md` |

## 7. systemd units

```bash
sudo cp /home/elvera/elvera-api-prod.service       /etc/systemd/system/
sudo cp /home/elvera/elvera-api-staging.service    /etc/systemd/system/
# Background worker (BullMQ: campaign email/SMS sends, etc.). One process
# per env, sharing the API code + /etc/elvera/<env>.env. Required for
# campaign sends to actually go out — without it, sends queue forever.
sudo cp /home/elvera/elvera-worker-prod.service    /etc/systemd/system/
sudo cp /home/elvera/elvera-worker-staging.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now elvera-worker-staging elvera-worker-prod
```

Allow the `elvera` user to restart its own services without a password. The
deploy workflow runs over a non-interactive SSH session (no TTY), so a `sudo`
that prompts for a password fails the deploy — this drop-in is what makes the
restart step work.

The deploy calls `sudo -n systemctl restart …` (bare `systemctl`, so it resolves
to the same path an interactive `sudo systemctl` would). The rule's path must be
the one sudo actually resolves to on this host — run `command -v systemctl` to
check (usually `/bin/systemctl`; on some hosts `/usr/bin/systemctl`).
**Include every unit, API and worker** — a rule that omits the worker units is
exactly why a deploy that adds a worker restart starts prompting for a password.

```bash
sudo visudo -f /etc/sudoers.d/elvera-restart
# Add (use the path from `command -v systemctl`; /bin/systemctl shown here):
elvera ALL=(root) NOPASSWD: /bin/systemctl restart elvera-api-prod, /bin/systemctl restart elvera-api-staging, /bin/systemctl restart elvera-worker-prod, /bin/systemctl restart elvera-worker-staging
```

Verify (must exit 0 without prompting):

```bash
sudo -l -U elvera | grep systemctl                 # shows the NOPASSWD entry
sudo -u elvera sudo -n systemctl restart elvera-api-staging
```

> If a deploy dies with `sudo: a password is required` at the restart step, this
> drop-in is missing, omits a unit, or its path doesn't match what
> `command -v systemctl` returns.

> The deploy workflow restarts the worker unit only once it's installed
> (it guards on `systemctl list-unit-files`), so you can ship the worker
> code first and install these units afterwards without breaking a deploy.
> Tail worker logs with `journalctl -u elvera-worker-staging -f`.

## 8. Nginx vhosts

```bash
sudo cp elveraone.com.conf         /etc/nginx/sites-available/
sudo cp app.elveraone.com.conf     /etc/nginx/sites-available/
sudo cp staging.elveraone.com.conf /etc/nginx/sites-available/

sudo ln -sf /etc/nginx/sites-available/elveraone.com.conf         /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/app.elveraone.com.conf     /etc/nginx/sites-enabled/
sudo ln -sf /etc/nginx/sites-available/staging.elveraone.com.conf /etc/nginx/sites-enabled/

sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

## 9. TLS via Certbot

Run once per domain — Certbot will edit the vhost in place:

```bash
sudo certbot --nginx -d elveraone.com -d www.elveraone.com
sudo certbot --nginx -d app.elveraone.com
sudo certbot --nginx -d staging.elveraone.com
```

Verify auto-renewal:

```bash
sudo certbot renew --dry-run
```

## 10. First deploy

Trigger GitHub Actions:

- Merge to `develop` → `deploy.yml` → staging job rsyncs into `/var/www/elvera/staging/`, runs migrations, restarts `elvera-api-staging`, polls `/health`.
- Publish a GitHub release → production job does the same for `/var/www/elvera/prod/` and `elvera-api-prod`.

Required GitHub secrets on the repo:

| Secret           | Value                                                                             |
| ---------------- | --------------------------------------------------------------------------------- |
| `DEPLOY_HOST`    | host IP or DNS                                                                    |
| `DEPLOY_USER`    | `elvera`                                                                          |
| `DEPLOY_SSH_KEY` | private key for an SSH key whose public half is in `~elvera/.ssh/authorized_keys` |

## 11. Smoke test

```bash
curl -sf https://app.elveraone.com/health      | jq .   # checks: db ok, redis ok
curl -sf https://app.elveraone.com/v1/ping     | jq .   # { pong: true, ts: ... }
curl -sfI https://elveraone.com/                       # 200 from SPA
curl -sfI https://staging.elveraone.com/v1/ping        # 200
```

If `/health` returns `503` with `checks.db === 'down'`: confirm the host's IP is in the DO MySQL "Trusted Sources" list and that `DB_SSL=true` is set.
