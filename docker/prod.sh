#!/bin/sh
# Обёртка docker compose для production-стека: подставляет docker/.env.prod и compose-файл.
#
#   docker/prod.sh init                      создать docker/.env.prod из шаблона (секреты генерируются)
#   docker/prod.sh up -d --build             собрать образы и запустить стек
#   docker/prod.sh ps | logs -f backend      любые команды docker compose
#   docker/prod.sh run --rm seed             первичное наполнение справочников и суперадмин
#
# Переменная PM_ENV_FILE позволяет указать другой env-файл (например, для проверки: docker/.env.prod.example).
set -eu

DIR="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE="${PM_ENV_FILE:-$DIR/.env.prod}"
COMPOSE_FILE="$DIR/docker-compose.prod.yml"
TEMPLATE="$DIR/.env.prod.example"

# Случайная hex-строка длиной 2*N символов
random_hex() {
  if command -v openssl > /dev/null 2>&1; then
    openssl rand -hex "$1"
  else
    head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

init_env() {
  if [ -e "$DIR/.env.prod" ]; then
    echo "docker/.env.prod уже существует - не перезаписываю." >&2
    exit 1
  fi
  tmp="$(mktemp)"
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      POSTGRES_PASSWORD=CHANGE_ME_GENERATE) line="POSTGRES_PASSWORD=$(random_hex 24)" ;;
      REDIS_PASSWORD=CHANGE_ME_GENERATE) line="REDIS_PASSWORD=$(random_hex 24)" ;;
      INTERNAL_API_TOKEN=CHANGE_ME_GENERATE) line="INTERNAL_API_TOKEN=$(random_hex 32)" ;;
      FILE_URL_SECRET=CHANGE_ME_GENERATE) line="FILE_URL_SECRET=$(random_hex 32)" ;;
      BOT_WEBHOOK_SECRET=CHANGE_ME_GENERATE) line="BOT_WEBHOOK_SECRET=$(random_hex 32)" ;;
    esac
    printf '%s\n' "$line" >> "$tmp"
  done < "$TEMPLATE"
  umask 077
  mv "$tmp" "$DIR/.env.prod"
  chmod 600 "$DIR/.env.prod"
  echo "Создан docker/.env.prod. Секреты сгенерированы; значения CHANGE_ME заполните вручную:"
  grep -n 'CHANGE_ME' "$DIR/.env.prod" || true
}

if [ "${1:-}" = "init" ]; then
  init_env
  exit 0
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Нет файла $ENV_FILE. Создайте его: docker/prod.sh init" >&2
  exit 1
fi

# Незаполненные значения (кроме проверки примера): без них стек стартует с неверной конфигурацией.
if [ -z "${PM_ENV_FILE:-}" ] && grep -v '^[[:space:]]*#' "$ENV_FILE" | grep -q 'CHANGE_ME'; then
  echo "В $ENV_FILE остались незаполненные значения CHANGE_ME:" >&2
  grep -n 'CHANGE_ME' "$ENV_FILE" | grep -v '^[0-9]*:[[:space:]]*#' >&2
  exit 1
fi

# Режим за внешним reverse-proxy (порты 80/443 заняты другим прокси): см. docker-compose.behind-proxy.yml.
if grep -q '^BEHIND_PROXY_NETWORK=..*' "$ENV_FILE"; then
  exec docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" -f "$DIR/docker-compose.behind-proxy.yml" "$@"
fi

exec docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
