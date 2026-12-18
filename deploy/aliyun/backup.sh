#!/usr/bin/env bash
set -euo pipefail
umask 077
exec 9>/run/lock/satellite-center-backup.lock
flock -n 9 || exit 0
destination=/var/backups/satellite-center
install -d -m 0700 "$destination"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
pending="$destination/.backup-$stamp.tar.gz.partial"
archive="$destination/backup-$stamp.tar.gz"
snapshot=$(mktemp "$destination/.snapshot-XXXXXXXX.tar")
trap 'rm -f "$pending" "$snapshot"' EXIT

# Capture quickly. An atomic JSON rename can change the directory while tar
# walks it. Retry a changed capture, but surface hard failures immediately.
for attempt in 1 2 3 4; do
  if tar --exclude='var/lib/satellite-center/data/backups' \
         --exclude='var/lib/satellite-center/data/flowus-requests' \
         --exclude='*.lock' --exclude='*.tmp' \
         -cf "$snapshot" -C / var/lib/satellite-center etc/satellite-center; then
    break
  else
    status=$?
    if (( status != 1 || attempt == 4 )); then
      exit "$status"
    fi
    echo "Data changed during capture (attempt $attempt), retrying." >&2
    sleep "$attempt"
  fi
done

# Compress the closed archive so ongoing updates cannot invalidate this step.
gzip -n -c "$snapshot" > "$pending"
gzip -t "$pending"
tar -tzf "$pending" >/dev/null
tar -tzf "$pending" var/lib/satellite-center/data/content.json \
    etc/satellite-center/website.env >/dev/null
mv "$pending" "$archive"
find "$destination" -maxdepth 1 -type f -name 'backup-*.tar.gz' -mtime +14 -delete
printf 'Created %s\n' "$archive"
