#!/bin/sh
# Общие функции скриптов бэкапа. Подключается через `. /scripts/lib.sh`.
# Окружение (PGHOST, PGUSER, PGPASSWORD, PGDATABASE) задаёт compose.

BACKUP_DIR="${BACKUP_DIR:-/backups}"
STORAGE_DIR="${STORAGE_DIR:-/storage}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
# Файл-метка последнего успешного бэкапа: по нему работает healthcheck контейнера.
LAST_OK_FILE="$BACKUP_DIR/.last-success"

log() {
  printf '%s [backup] %s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$*"
}

die() {
  log "ERROR: $*" >&2
  exit 1
}

# Последний файл по шаблону (имена содержат метку времени, поэтому сортировка по имени = по времени).
latest_file() {
  # shellcheck disable=SC2012
  ls -1 "$BACKUP_DIR"/$1 2>/dev/null | sort | tail -n 1
}
