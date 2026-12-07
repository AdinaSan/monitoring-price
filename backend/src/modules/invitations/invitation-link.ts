/** Адрес deep link Telegram: `https://t.me/<бот>?start=<параметр>`. */
export const TELEGRAM_LINK_ORIGIN = 'https://t.me';

/** Query-параметр deep link, который бот получает как `/start <токен>`. */
export const TELEGRAM_START_PARAM = 'start';

/** Ссылка-приглашение: оператор открывает её, бот получает `/start <token>`. */
export function buildInvitationLink(
  botUsername: string,
  token: string,
): string {
  const url = new URL(`/${botUsername}`, TELEGRAM_LINK_ORIGIN);
  url.searchParams.set(TELEGRAM_START_PARAM, token);
  return url.toString();
}
