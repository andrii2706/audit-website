# Going live on a UAhosting VPS

The client's current UAhosting plan is shared PHP hosting (cPanel, 512 MB–1 GB RAM per account, PHP only): it can't
run Strapi + Next.js. The project goes to a **UAhosting VPS** (same provider and billing; tested target:
**CX-23** — 2 vCPU, 4 GB RAM, Germany — or **UAX-1** — Ukraine). Domain, DNS and the mailboxes stay on the
existing account; only the website's A records change.

```
visitors ─► bp-audit.com.ua ─┐                     ┌─ Next.js :3000 ─┐
editors  ─► cms.bp-audit…  ──┼─► nginx (VPS) ──────┤                 ├─► SQLite + uploads (shared/)
                              │   HTTPS, limits     └─ Strapi  :1337 ─┘
GitHub Actions ── rsync/SSH ─► releases/<id> ─► scripts/server-deploy.sh (build, health check, rollback)
UAhosting cPanel: DNS zone (A records) + mail (mail.bp-audit.com.ua, SMTP for the lead e-mails)
```

A step-by-step version with screenshots of each check lives in the Claude Doc «Запуск bp-audit.com.ua на VPS
UAhosting». This file is the short technical path.

## 0. Before you start

- VPS ordered (Ubuntu 24.04), its IP and root access. Put your SSH key on it:
  `type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh root@<IP> "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"` (PowerShell).
- cPanel access for the DNS zone (the client changes the cPanel password first — the old one was e-mailed in plain text).
- Mailbox `site@bp-audit.com.ua` created in cPanel → Email Accounts (the website sends lead e-mails from it).
- Private GitHub repository with branches `main` and `staging`.

## 1. Prepare the server — one command

```bash
scp -r scripts/server root@<IP>:/root/bp-setup                       # from the project folder
ssh root@<IP> 'STAGING_LEAD_TO=you@example.com bash /root/bp-setup/setup.sh'
```

`scripts/server/setup.sh` (safe to re-run; never replaces existing secrets):

| Step | Result |
| --- | --- |
| Packages | Node 22, nginx, PM2, certbot, sqlite3, rclone, fail2ban, unattended-upgrades, ufw, fonts-dejavu-core (watermark text) |
| Swap | 2 GB (the Strapi admin build needs it) |
| User `deploy` | Owns `/srv/audit` (production) and `/srv/audit-staging`; PM2 starts with the server |
| Secrets | `shared/cms.env` + `shared/web.env.local` per environment, all keys generated, `chmod 600`; `STRAPI_URL` internal, `STRAPI_PUBLIC_URL` = the `cms.` address |
| nginx | `scripts/server/nginx/*` → sites for `bp-audit.com.ua`, `cms.`, `staging.`, `cms-staging.`; `www.` → 301 to `https://bp-audit.com.ua`; rate limits; password on the staging website |
| Security | ufw (SSH + HTTP/HTTPS only), fail2ban (SSH + nginx limits), automatic security updates, SSH keys only |
| Backups | `/usr/local/bin/bp-audit-backup` every night 03:15 → `/srv/backups` (mode 700), 14 days: database, uploads, env files; optional off-server copy (`/etc/bp-audit-backup.env`) — see [Backups](#backups) |
| Logs | `pm2-logrotate` for `deploy`: 10 MB per file, 14 files kept, gzip, rotated daily |
| GitHub | Deploy key for Actions; the values for the GitHub secrets are written to `/root/github-secrets.txt` |

It prints the staging website password once (or set `STAGING_PASSWORD=`). Variables: see the header of the script.

Re-running it is safe: secrets, the staging password and `/etc/bp-audit-backup.env` are kept, and an nginx site file
that certbot has already extended with HTTPS (it contains `ssl_certificate`) is **left as it is** with a notice, so
the TLS blocks survive. `FORCE_NGINX=1` re-renders such files from the templates (e.g. to pick up new rate limits);
the HTTPS blocks are then gone until you run certbot again:

```bash
FORCE_NGINX=1 bash /root/bp-setup/setup.sh
certbot certificates                                         # the names and domains of the existing certificates
certbot --nginx --reinstall --redirect -d cms.bp-audit.com.ua -d staging.bp-audit.com.ua -d cms-staging.bp-audit.com.ua
certbot --nginx --reinstall --redirect -d bp-audit.com.ua -d www.bp-audit.com.ua   # only after launch day
```

Then on the server:

```bash
nano /srv/audit/shared/web.env.local            # SMTP_PASS= password of site@bp-audit.com.ua (staging too, if it sends mail)
```

## 2. DNS for the new subdomains (old site keeps working)

cPanel → Domains → **Zone Editor** → Manage `bp-audit.com.ua` → add A records **cms**, **staging**, **cms-staging** → VPS IP.
Don't touch `MX`, `mail`, `webmail`, `autodiscover`, `TXT` (mail). Check: `nslookup cms.bp-audit.com.ua`.

```bash
certbot --nginx -d cms.bp-audit.com.ua -d staging.bp-audit.com.ua -d cms-staging.bp-audit.com.ua
systemctl list-timers | grep certbot      # certbot.timer must be listed (renews twice a day when due)
certbot renew --dry-run                   # must end with "Congratulations, all simulated renewals succeeded"
```

## 3. GitHub

Settings → Environments → `production` and `staging` (details: [CI-CD.md](CI-CD.md#3-github-settings)):

| | production | staging |
| --- | --- | --- |
| Secrets `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS` | from `/root/github-secrets.txt` | same |
| Variable `APP_DIR` / `APP_NAME` | `/srv/audit` / `audit` | `/srv/audit-staging` / `audit-staging` |
| Variable `CMS_PORT` / `WEB_PORT` | `1337` / `3000` | `1338` / `3001` |
| Variable `SITE_URL` | `https://bp-audit.com.ua` | `https://staging.bp-audit.com.ua` |
| Variable `CMS_URL` (public check after each deploy) | `https://cms.bp-audit.com.ua` | `https://cms-staging.bp-audit.com.ua` |

Then `rm /root/github-secrets.txt` on the server. Production: enable **Required reviewers** and allow only `main`.

## 4. First deploy and admins

1. Actions → **CI / Deploy** → Run workflow → `staging`. The first run builds, seeds the content (uk + en) and writes
   `STRAPI_WEB_TOKEN` into `shared/web.env.local` itself.
2. **Right away** open `https://cms-staging.bp-audit.com.ua/admin` and register the first admin (until then anyone
   who finds the page could).
3. Same for production (`main`) → `https://cms.bp-audit.com.ua/admin`.
4. `sed -i 's/^SEED_ON_EMPTY=.*/SEED_ON_EMPTY=false/' /srv/audit*/shared/cms.env && pm2 restart audit-cms audit-staging-cms` (as `deploy`).
5. Invite the client's people: Settings → Users → Invite new user → role **Editor** (owner: a second Super Admin).
   Manual for them: the Claude Doc «Як користуватися адмінкою сайту».

## 5. Content from the old site (before switching the domain)

As `deploy`, while the old site is still online:

```bash
pm2 stop audit-cms
cd /srv/audit/current/cms && IMPORT_MEDIA=true NODE_ENV=production npm run start   # wait for "[import-media] N files imported", Ctrl+C
pm2 start audit-cms
```

Then upload what's missing in the admin (team photos, report PDFs marked «Файл ще не завантажено») and replace the
temporary logo (`web/src/components/BrandMark.tsx`) with the client's vector file.

Preview production before the switch: add `<IP> bp-audit.com.ua` to your `hosts` file, open http://bp-audit.com.ua, remove the line.

## 6. Launch day

1. cPanel → Backup: download `public_html` + the Joomla database (keep the old site on the hosting for 2–4 weeks).
2. Zone Editor: A `bp-audit.com.ua` and `www` → VPS IP. Wait until `nslookup` shows it (up to 4 h).
3. `certbot --nginx -d bp-audit.com.ua -d www.bp-audit.com.ua` — `www` must be on the certificate too: nginx answers
   `https://www.…` itself (with the 301 to `https://bp-audit.com.ua`), so it needs a valid certificate for that name.
   Then `certbot renew --dry-run`.
4. `pm2 restart audit-cms` (as `deploy`) — refreshes the site's page cache.
5. Checks: [DEPLOYMENT.md → Production checklist](DEPLOYMENT.md#production-checklist), `npm run check-mail -- you@example.com` in `/srv/audit/current/web`.
6. Google Search Console / Bing: verification codes → `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` in
   `shared/web.env.local`, redeploy, submit `https://bp-audit.com.ua/sitemap.xml`.

Rollback of the switch: put the old IP back in the two A records.

## Everyday

- Content: editors change it in the admin — no deploy.
- Code: push to `staging` → check → PR `staging → main` → production. A failed deploy keeps the previous version running.
- Logs: `pm2 logs audit-web`, `pm2 logs audit-cms` (rotated by pm2-logrotate; old files in `~deploy/.pm2/logs/*.gz`).
- Backups: see below. Restore: the header of `scripts/server/backup.sh`.

## Backups

Every night at 03:15 `bp-audit-backup` (= `scripts/server/backup.sh`, as `deploy`) writes into `/srv/backups`
(mode 700, owner `deploy`; log: `/srv/backups/backup.log`), kept 14 days:

| File | Content |
| --- | --- |
| `data-<date>.db` | SQLite snapshot: content + leads |
| `uploads-<date>.tgz` | images and PDFs uploaded in the admin |
| `env-<date>.tgz` (mode 600) | `shared/cms.env` + `shared/web.env.local` — `APP_KEYS`, `ENCRYPTION_KEY`, `API_TOKEN_SALT`, the website token. Without them a restored database is useless. |

**Production only.** Staging (`/srv/audit-staging`) is not backed up: its content is a copy for previews and its
leads are tests.

**Off-server copy (recommended).** A backup on the same disk doesn't survive losing the VPS. With rclone (installed by
setup.sh) the script also copies each night's files to a remote and deletes remote copies older than 30 days:

```bash
sudo -u deploy -H rclone config     # e.g. Google Drive remote "gdrive", then a `crypt` remote "gdrive-crypt" on gdrive:bp-audit
                                    # (Drive needs a browser: answer "n" to auto config and run `rclone authorize "drive"` on your PC)
nano /etc/bp-audit-backup.env       # uncomment BACKUP_RCLONE_REMOTE=gdrive-crypt:bp-audit (optionally BACKUP_REMOTE_KEEP_DAYS=30)
sudo -u deploy -H bp-audit-backup && tail -3 /srv/backups/backup.log   # "Off-server copy done → …"
```

- Use an encrypted (`crypt`) remote: the env archive holds the site's secrets.
- Save `~deploy/.config/rclone/rclone.conf` (or at least the crypt passwords) in the password manager. Without it the
  encrypted copies can't be read after losing the server.
- Without `BACKUP_RCLONE_REMOTE` the log says «Off-server copy skipped» each night. A failed upload is logged as
  «Off-server copy FAILED», the local backups stay, and the script exits 1.
- Without rclone, copy the files off by hand weekly: `scp deploy@<IP>:/srv/backups/*-<date>.* D:\backups\bp-audit\`
  (keep the `env-*` files as safe as passwords).

## Already set-up server: one-time commands

setup.sh does all of this on a new server. On a server prepared before these changes, run as root:

```bash
# New backup script (adds the env files and the off-server copy) + its settings file + private backup folder
scp -r scripts/server root@<IP>:/root/bp-setup      # from your computer first
install -m 755 /root/bp-setup/backup.sh /usr/local/bin/bp-audit-backup
apt-get install -y rclone
chown deploy:deploy /srv/backups && chmod 700 /srv/backups
# then create /etc/bp-audit-backup.env (root:deploy, 640) — or simply re-run setup.sh, which does all of the above

# PM2 log rotation (as deploy)
sudo -u deploy -H pm2 install pm2-logrotate
sudo -u deploy -H pm2 set pm2-logrotate:max_size 10M
sudo -u deploy -H pm2 set pm2-logrotate:retain 14
sudo -u deploy -H pm2 set pm2-logrotate:compress true
sudo -u deploy -H pm2 set pm2-logrotate:rotateInterval '0 0 * * *'

# Certificate renewal
systemctl list-timers | grep certbot
certbot renew --dry-run
```

Telemetry (18.12.2026): setup.sh now writes `STRAPI_TELEMETRY_DISABLED=true` into `shared/cms.env` and
`NEXT_TELEMETRY_DISABLED=1` into `shared/web.env.local`, but it never rewrites env files that already exist. On a server
set up earlier, add the lines by hand (as root), then restart:

```bash
for d in /srv/audit /srv/audit-staging; do
  [ -d "$d/shared" ] || continue
  grep -q '^STRAPI_TELEMETRY_DISABLED=' "$d/shared/cms.env" || echo 'STRAPI_TELEMETRY_DISABLED=true' >> "$d/shared/cms.env"
  grep -q '^NEXT_TELEMETRY_DISABLED=' "$d/shared/web.env.local" || echo 'NEXT_TELEMETRY_DISABLED=1' >> "$d/shared/web.env.local"
done
sudo -u deploy -H pm2 restart all
```

nginx changes of 18.12.2026 (Strapi's `/mcp` closed, `/api/document/` limited to 2/s, staging `X-Robots-Tag: noindex`,
the optional `ADMIN_ALLOW_IPS`) are in the site template: they reach a server only when its site file is re-rendered,
i.e. `FORCE_NGINX=1 bash /root/bp-setup/setup.sh` once the file has HTTPS, then the certbot lines below.

Re-running `bash /root/bp-setup/setup.sh` is the simplest way (it keeps secrets and HTTPS site files). It does **not**
add the `www` → `bp-audit.com.ua` redirect to a production site file that already has HTTPS (the `cms.` certificate
counts). To add it: `FORCE_NGINX=1 bash /root/bp-setup/setup.sh`, then the `certbot --reinstall` lines of
[section 1](#1-prepare-the-server--one-command) (the second one only once the main domain has its certificate).

## Admin only from the office (optional)

When the client has a static office IP, the Strapi admin (`/admin`, its login and its API) can be limited to it:

```bash
ADMIN_ALLOW_IPS=203.0.113.7,198.51.100.0/24 FORCE_NGINX=1 bash /root/bp-setup/setup.sh   # then the certbot lines above
```

`setup.sh` adds `allow <address>;` for each entry plus `deny all;` to `location /admin` and `location = /admin/login` on
both CMS hosts; others get 403. Entries must be IPv4/IPv6 addresses or CIDRs (anything else stops the script). Empty (the
default) = the admin is open to everyone, as before. Remember the variable on every later run of setup.sh that
re-renders the site file, and that people working from home then need a VPN to the office. Don't use HTTP basic auth
instead: the admin sends its own `Authorization: Bearer` header, which breaks it.

## Admin password reset (no e-mail)

Strapi has no e-mail provider here, so «Forgot password» in the admin sends nothing. Reset a password on the server
instead (as root; the command asks for the new password — never put it on the command line or into a file):

```bash
cd /srv/audit/current/cms && sudo -u deploy -H npx strapi admin:reset-user-password --email <admin e-mail>
# staging: cd /srv/audit-staging/current/cms && …
```

It runs as `deploy` (the owner of the release and of `shared/`) in the active release (`current` → `releases/<id>`,
`scripts/server-deploy.sh`), whose `.env` and `.tmp` point at the live database. No restart needed.
