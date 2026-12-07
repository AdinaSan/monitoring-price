#!/bin/sh
# Планировщик бэкапов: раз в сутки в BACKUP_SCHEDULE_HOUR (по TZ контейнера) запускает backup.sh.
# Без cron-демона: контейнер просто спит до нужного часа. Ошибка бэкапа пишется в лог, цикл продолжается.
set -eu
. /scripts/lib.sh

hour="${BACKUP_SCHEDULE_HOUR:-3}"
case "$hour" in
  '' | *[!0-9]*) die "BACKUP_SCHEDULE_HOUR должен быть числом 0-23" ;;
esac
hour="$(echo "$hour" | sed 's/^0*//')"
hour="${hour:-0}"
[ "$hour" -le 23 ] || die "BACKUP_SCHEDULE_HOUR должен быть числом 0-23"

mkdir -p "$BACKUP_DIR"
log "планировщик запущен: бэкап ежедневно в ${hour}:00, хранение ${BACKUP_RETENTION_DAYS} дн."

# Секунд до ближайшего hour:00 (десятичные «08»/«09» не считаем восьмеричными).
seconds_until_next_run() {
  now_h="$(date +%H | sed 's/^0*//')"; now_m="$(date +%M | sed 's/^0*//')"; now_s="$(date +%S | sed 's/^0*//')"
  now=$(( ${now_h:-0} * 3600 + ${now_m:-0} * 60 + ${now_s:-0} ))
  target=$(( hour * 3600 ))
  delay=$(( target - now ))
  [ "$delay" -gt 0 ] || delay=$(( delay + 86400 ))
  echo "$delay"
}

# Сигналы: быстро завершаемся при остановке контейнера.
trap 'log "остановка"; exit 0' TERM INT

# Первый бэкап сразу, если ещё нет ни одного: сразу видно, что связка с БД работает.
if [ -z "$(latest_file 'db_*.dump')" ]; then
  /scripts/backup.sh || log "первый бэкап не удался"
fi

while true; do
  delay="$(seconds_until_next_run)"
  log "следующий бэкап через ${delay} с"
  sleep "$delay" &
  sleep_pid=$!
  wait "$sleep_pid" || true
  /scripts/backup.sh || log "бэкап не удался, повтор завтра"
done
