import {
  buildDataCheckString,
  signDataCheckString,
} from '../../modules/app-auth/telegram-init-data';

/** Поля initData, из которых тест собирает подписанную строку. */
export interface InitDataFields {
  telegramId: number;
  authDate: Date;
  /** Дополнительные поля (`query_id`, `chat_type`…) или подмена стандартных. */
  extra?: Record<string, string>;
}

const MS_PER_SECOND = 1_000;

/**
 * Строка initData, подписанная так же, как её подписывает Telegram, — для тестов
 * с фиктивным токеном бота. Возвращает «сырую» строку, как `Telegram.WebApp.initData`.
 */
export function signInitData(fields: InitDataFields, botToken: string): string {
  const pairs = new Map<string, string>([
    ['query_id', 'AAHdF6IQAAAAAN0XohDhrOrc'],
    [
      'user',
      JSON.stringify({
        id: fields.telegramId,
        first_name: 'Dilnoza',
        username: 'dilnoza_yu',
        language_code: 'uz',
      }),
    ],
    [
      'auth_date',
      String(Math.floor(fields.authDate.getTime() / MS_PER_SECOND)),
    ],
    ...Object.entries(fields.extra ?? {}),
  ]);
  const hash = signDataCheckString(buildDataCheckString(pairs), botToken);
  const params = new URLSearchParams([...pairs.entries(), ['hash', hash]]);
  return params.toString();
}
