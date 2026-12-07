#!/bin/sh
# Проверка восстановления: последний дамп разворачивается во ВРЕМЕННУЮ БД, проверяется и удаляется.
# Рабочая БД не затрагивается. Запуск (раз в неделю и после любых изменений бэкапа):
#   docker/prod.sh run --rm restore-check
# Код возврата 0 - копия пригодна; иначе скрипт пишет, что не так.
set -eu
. /scripts/lib.sh

check_db="${PGDATABASE}_restore_check"
db_name="${1:-$(basename "$(latest_file 'db_*.dump')" 2>/dev/null || true)}"
[ -n "$db_name" ] && [ -f "$BACKUP_DIR/$db_name" ] || die "дамп БД не найден в $BACKUP_DIR"
log "проверяю $db_name во временной БД $check_db"

if [ -f "$BACKUP_DIR/$db_name.sha256" ]; then
  (cd "$BACKUP_DIR" && sha256sum -c "$db_name.sha256") || die "контрольная сумма не совпала"
fi

cleanup() {
  PGDATABASE=postgres psql --quiet -c "DROP DATABASE IF EXISTS \"$check_db\"" > /dev/null 2>&1 || true
}
trap cleanup EXIT

PGDATABASE=postgres psql -v ON_ERROR_STOP=1 --quiet -c "DROP DATABASE IF EXISTS \"$check_db\"" -c "CREATE DATABASE \"$check_db\""
pg_restore --no-owner --exit-on-error --dbname="$check_db" "$BACKUP_DIR/$db_name"

q() { PGDATABASE="$check_db" psql -v ON_ERROR_STOP=1 -At -c "$1"; }

tables="$(q "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")"
[ "$tables" -gt 0 ] || die "в восстановленной БД нет таблиц"
migrations="$(q "SELECT count(*) FROM drizzle.__drizzle_migrations")"
[ "$migrations" -gt 0 ] || die "таблица миграций пуста"
users="$(q "SELECT count(*) FROM users")"
regions="$(q "SELECT count(*) FROM regions")"
log "таблиц: $tables, миграций: $migrations, пользователей: $users, регионов: $regions"

storage_name="$(basename "$(latest_file 'storage_*.tar.gz')" 2>/dev/null || true)"
if [ -n "$storage_name" ]; then
  files="$(tar -tzf "$BACKUP_DIR/$storage_name" | wc -l)"
  log "архив файлов $storage_name читается, записей: $files"
else
  log "архива файлов нет (хранилище пусто или бэкап файлов отключён)"
fi

log "OK: копия $db_name восстанавливается"
