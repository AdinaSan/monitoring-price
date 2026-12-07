#!/bin/sh
# Восстановление из бэкапа. ЗАМЕНЯЕТ данные БД (и при указании - файлов) содержимым копии.
#
# Использование (через docker/prod.sh, перед этим остановите backend и бота):
#   docker/prod.sh stop backend bot
#   docker/prod.sh run --rm restore --yes                    # последняя копия БД + последний архив файлов
#   docker/prod.sh run --rm restore --yes db_20260101_030000.dump storage_20260101_030000.tar.gz
#   docker/prod.sh run --rm restore --yes --db-only          # только БД
#   docker/prod.sh up -d
# Без --yes скрипт только показывает, что будет восстановлено.
set -eu
. /scripts/lib.sh

confirm=no
db_only=no
db_name=""
storage_name=""
for arg in "$@"; do
  case "$arg" in
    --yes) confirm=yes ;;
    --db-only) db_only=yes ;;
    db_*.dump) db_name="$arg" ;;
    storage_*.tar.gz) storage_name="$arg" ;;
    *) die "неизвестный аргумент: $arg" ;;
  esac
done

[ -n "$db_name" ] || db_name="$(basename "$(latest_file 'db_*.dump')" 2>/dev/null || true)"
[ -n "$db_name" ] && [ -f "$BACKUP_DIR/$db_name" ] || die "дамп БД не найден в $BACKUP_DIR"

if [ "$db_only" = no ]; then
  # Архив файлов с той же меткой времени, что у дампа; иначе последний.
  if [ -z "$storage_name" ]; then
    candidate="storage_${db_name#db_}"
    candidate="${candidate%.dump}.tar.gz"
    if [ -f "$BACKUP_DIR/$candidate" ]; then
      storage_name="$candidate"
    else
      storage_name="$(basename "$(latest_file 'storage_*.tar.gz')" 2>/dev/null || true)"
    fi
  fi
fi

log "БД:      $db_name"
log "Файлы:   ${storage_name:-не восстанавливаются}"
log "Целевая БД: $PGDATABASE на $PGHOST"

# Контрольные суммы, если они есть.
for f in "$db_name" ${storage_name:+"$storage_name"}; do
  if [ -f "$BACKUP_DIR/$f.sha256" ]; then
    (cd "$BACKUP_DIR" && sha256sum -c "$f.sha256") || die "контрольная сумма $f не совпала"
  fi
done

if [ "$confirm" != yes ]; then
  log "Это пробный запуск. Добавьте --yes, чтобы заменить данные."
  exit 0
fi

log "Закрываю чужие соединения и пересоздаю БД $PGDATABASE"
# Подключаемся к служебной БД postgres: к восстанавливаемой подключаться нельзя.
PGDATABASE=postgres psql -v ON_ERROR_STOP=1 --quiet <<SQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$PGDATABASE' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS "$PGDATABASE";
CREATE DATABASE "$PGDATABASE" OWNER "$PGUSER";
SQL

log "pg_restore"
pg_restore --no-owner --exit-on-error --dbname="$PGDATABASE" "$BACKUP_DIR/$db_name"

if [ -n "$storage_name" ]; then
  log "Восстанавливаю файлы в $STORAGE_DIR"
  mkdir -p "$STORAGE_DIR"
  # Очищаем содержимое тома (сам том остаётся), затем распаковываем архив.
  find "$STORAGE_DIR" -mindepth 1 -delete
  tar -C "$STORAGE_DIR" -xzf "$BACKUP_DIR/$storage_name"
  # Бэкенд работает под пользователем node (uid 1000)
  chown -R 1000:1000 "$STORAGE_DIR"
fi

log "Восстановление завершено. Запустите сервисы: docker/prod.sh up -d"
