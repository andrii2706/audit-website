#!/usr/bin/env bash
# Nightly backup of the production CMS (staging is not backed up: its content is a test copy, so are its leads):
#   data-<date>.db      SQLite database (content + leads), a consistent snapshot taken while Strapi runs
#   uploads-<date>.tgz  files uploaded in the admin (shared/uploads)
#   env-<date>.tgz      shared/cms.env + shared/web.env.local, mode 600. They hold APP_KEYS, ENCRYPTION_KEY,
#                       API_TOKEN_SALT and the website token: a database restored without them is useless.
# Kept KEEP_DAYS (14) days in /srv/backups (mode 700, owner deploy).
#
# Optional off-server copy: set BACKUP_RCLONE_REMOTE (e.g. gdrive-crypt:bp-audit — use an rclone `crypt` remote, the
# env archive is secret) in /etc/bp-audit-backup.env or in the environment. Tonight's files are copied there and remote
# backups older than BACKUP_REMOTE_KEEP_DAYS (30) are deleted. A failed upload never touches the local backups; the
# script then exits 1, after the local backup is complete. Unset = one "skipped" line in the log.
#
# Installed by setup.sh as /usr/local/bin/bp-audit-backup, run by /etc/cron.d/bp-audit-backup as `deploy`
# (log: /srv/backups/backup.log). By hand: sudo -u deploy -H /usr/local/bin/bp-audit-backup
#
# Restore (as deploy; production: /srv/audit, PM2 names audit-cms / audit-web):
#   0. Only from the off-server copy — on a new server first put back ~deploy/.config/rclone/rclone.conf (keep a copy
#      in your password manager: a crypt remote can't be read without its passwords), then:
#        rclone lsl gdrive-crypt:bp-audit                                         # pick a date
#        rclone copy gdrive-crypt:bp-audit /srv/backups --include '*-<date>.*'
#   1. pm2 stop audit-cms audit-web
#   2. Database: cp /srv/backups/data-<date>.db /srv/audit/shared/cms-tmp/data.db
#                rm -f /srv/audit/shared/cms-tmp/data.db-wal /srv/audit/shared/cms-tmp/data.db-shm
#   3. Uploads:  tar xzf /srv/backups/uploads-<date>.tgz -C /srv/audit/shared
#   4. Env files (new server, or the secrets in shared/ no longer match the database):
#                tar xzf /srv/backups/env-<date>.tgz -C /srv/audit/shared
#                chmod 600 /srv/audit/shared/cms.env /srv/audit/shared/web.env.local
#   5. pm2 start audit-cms audit-web. On a new server: setup.sh first (it keeps env files that already exist, so
#      restore them before it or overwrite its fresh ones as in step 4), then steps 2–4, then a deploy from GitHub.
set -euo pipefail
APP_DIR="${APP_DIR:-/srv/audit}"
DEST="${BACKUP_DIR:-/srv/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
CONFIG="${BACKUP_CONFIG:-/etc/bp-audit-backup.env}"
STAMP="$(date +%F)"
SHARED="$APP_DIR/shared"

log() { echo "$(date '+%F %T') $*"; }

# The environment wins over the config file.
if [ -z "${BACKUP_RCLONE_REMOTE:-}" ] && [ -r "$CONFIG" ]; then
  # shellcheck source=/dev/null
  . "$CONFIG"
fi
REMOTE="${BACKUP_RCLONE_REMOTE:-}"
REMOTE_KEEP_DAYS="${BACKUP_REMOTE_KEEP_DAYS:-30}"

umask 077
mkdir -p "$DEST"
chmod 700 "$DEST"

backup_database() {
  [ -f "$SHARED/cms-tmp/data.db" ] || return 0
  # .backup is safe while Strapi is running (consistent snapshot).
  sqlite3 "$SHARED/cms-tmp/data.db" ".backup '$DEST/data-$STAMP.db'"
}

backup_uploads() {
  [ -d "$SHARED/uploads" ] || return 0
  tar czf "$DEST/uploads-$STAMP.tgz" -C "$SHARED" uploads
}

backup_env_files() {
  local files=() name
  for name in cms.env web.env.local; do
    if [ -f "$SHARED/$name" ]; then files+=("$name"); fi
  done
  [ "${#files[@]}" -gt 0 ] || return 0
  tar czf "$DEST/env-$STAMP.tgz" -C "$SHARED" "${files[@]}"
  chmod 600 "$DEST/env-$STAMP.tgz"
}

prune_local() {
  find "$DEST" -maxdepth 1 -type f \( -name 'data-*.db' -o -name 'uploads-*.tgz' -o -name 'env-*.tgz' \) \
    -mtime +"$KEEP_DAYS" -delete
}

# Copies tonight's files to $REMOTE, then deletes remote backups older than REMOTE_KEEP_DAYS (only our file names).
copy_off_server() {
  if ! command -v rclone >/dev/null; then
    log "Off-server copy FAILED: rclone is not installed (apt-get install rclone)"
    return 1
  fi
  if ! rclone copy "$DEST" "$REMOTE" --include "data-$STAMP.db" --include "uploads-$STAMP.tgz" --include "env-$STAMP.tgz"; then
    log "Off-server copy FAILED: rclone copy to $REMOTE (local backups kept)"
    return 1
  fi
  if ! rclone delete "$REMOTE" --min-age "${REMOTE_KEEP_DAYS}d" \
      --include 'data-*.db' --include 'uploads-*.tgz' --include 'env-*.tgz'; then
    log "Off-server copy done, but pruning $REMOTE FAILED (older than ${REMOTE_KEEP_DAYS} days)"
    return 1
  fi
  log "Off-server copy done → $REMOTE (kept there ${REMOTE_KEEP_DAYS} days)"
}

backup_database
backup_uploads
backup_env_files
prune_local
log "Backup $STAMP done → $DEST"

if [ -z "$REMOTE" ]; then
  log "Off-server copy skipped (BACKUP_RCLONE_REMOTE is not set in $CONFIG)"
  exit 0
fi
copy_off_server
