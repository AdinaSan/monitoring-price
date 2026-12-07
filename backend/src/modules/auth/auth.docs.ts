import { ADMIN_SESSION_COOKIE } from '../../common/constants/auth.constants';
import { HttpHeader } from '../../common/constants/http-headers.constants';

/** Описания эндпоинтов входа для Swagger (вынесены, чтобы контроллер оставался коротким). */

export const LOGIN_DESCRIPTION = [
  'Проверяет логин и пароль сотрудника офиса, создаёт сессию и ставит cookie',
  `\`${ADMIN_SESSION_COOKIE}\` (HttpOnly, SameSite=Lax, Secure в production). Тело ответа — \`Me\`.`,
  '',
  '- Кто вызывает: экран входа админки, без сессии. Запрос — с `credentials: "include"`.',
  '- Логин без учёта регистра. Пароль проверяется по хешу argon2id.',
  '- Неверный логин или пароль — 401 `AUTH_INVALID_CREDENTIALS` с `attempts_left`; что именно неверно, не сообщается.',
  '- После `login_max_failed_attempts` (5) неудач подряд вход блокируется на `login_lockout_minutes` (15):',
  `  эта и следующие попытки — 429 \`AUTH_LOCKED\` с заголовком \`${HttpHeader.RetryAfter}\`; во время блокировки пароль не проверяется.`,
  '- Несуществующий логин ведёт себя так же (счётчик по логину, та же блокировка, то же время ответа) — существование логина не раскрывается.',
  '- Успешный вход обнуляет счётчик. Отключённая учётная запись или без офисной роли — 403 `AUTH_ACCESS_DENIED` с контактом суперадмина (только при верном пароле).',
  '- `remember: false` — сессия гаснет после `admin_session_ttl_hours` (12 ч) бездействия, cookie сессионная;',
  '  `remember: true` — cookie и сессия на `admin_session_remember_ttl_days` (30 дней), продлеваются при активности.',
  `- CSRF: запрос из браузера с \`${HttpHeader.Origin}\` не из CORS_ORIGINS — 403 \`ORIGIN_NOT_ALLOWED\`.`,
  '- Побочные эффекты: запись в журнал попыток входа (IP, User-Agent, причина), `last_login_at`. В журнал аудита вход не пишется.',
].join('\n');

export const LOGOUT_DESCRIPTION = [
  'Завершает текущую сессию и удаляет cookie.',
  '',
  '- Кто вызывает: меню аккаунта «Выйти».',
  '- Без cookie или с уже завершённой сессией — тоже 204 (повтор безопасен).',
  '- Остальные сеансы пользователя не затрагиваются (для них — `DELETE /admin/me/sessions`).',
].join('\n');
