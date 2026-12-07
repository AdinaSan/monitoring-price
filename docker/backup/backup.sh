#!/bin/sh
# Один бэкап: дамп PostgreSQL (custom format) + архив хранилища файлов + удаление старых копий.
# Файлы: $BACKUP_DIR/db_<метка>.dump и $BACKUP_DIR/storage_<метка>.tar.gz (+ .sha256 к каждому).
# Вручную: docker/prod.sh exec backup /scripts/backup.sh
set -eu
. /scripts/lib.sh

umask 077
stamp="$(date '+%Y%m%d_%H%M%S')"
db_file="$BACKUP_DIR/db_${stamp}.dump"
storage_file="$BACKUP_DIR/storage_${stamp}.tar.gz"

mkdir -p "$BACKUP_DIR"

# Пишем во временный файл и переименовываем: недописанный бэкап не примут за готовый.
log "pg_dump $PGDATABASE -> $(basename "$db_file")"
pg_dump --format=custom --compress=6 --no-owner --file="$db_file.part"
pg_restore --list "$db_file.part" > /dev/null || die "дамп БД не читается pg_restore"
mv "$db_file.part" "$db_file"

if [ -d "$STORAGE_DIR" ]; then
  log "tar $STORAGE_DIR -> $(basename "$storage_file")"
  tar -C "$STORAGE_DIR" -czf "$storage_file.part" .
  tar -tzf "$storage_file.part" > /dev/null || die "архив хранилища повреждён"
  mv "$storage_file.part" "$storage_file"
else
  log "каталог $STORAGE_DIR не найден, архив файлов пропущен"
fi

(
  cd "$BACKUP_DIR"
  sha256sum "$(basename "$db_file")" > "$(basename "$db_file").sha256"
  if [ -f "$storage_file" ]; then
    sha256sum "$(basename "$storage_file")" > "$(basename "$storage_file").sha256"
  fi
)

# Хранение: удаляем всё старше BACKUP_RETENTION_DAYS суток.
log "удаляю копии старше $BACKUP_RETENTION_DAYS дн."
find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name 'db_*.dump*' -o -name 'storage_*.tar.gz*' \) \
  -mtime "+$BACKUP_RETENTION_DAYS" -print -delete

date '+%s' > "$LAST_OK_FILE"
log "готово: $(du -h "$db_file" | cut -f1) БД, файлы: $([ -f "$storage_file" ] && du -h "$storage_file" | cut -f1 || echo '-')"
