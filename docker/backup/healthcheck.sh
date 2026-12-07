#!/bin/sh
# Healthcheck сервиса backup: последний успешный бэкап не старше 36 часов.
# Первые сутки после запуска (метки ещё нет) контейнер считается здоровым - проверяется start_period.
set -eu
. /scripts/lib.sh

max_age=$(( 36 * 3600 ))
[ -f "$LAST_OK_FILE" ] || exit 1
last="$(cat "$LAST_OK_FILE")"
now="$(date '+%s')"
[ $(( now - last )) -le "$max_age" ]
