import { Locale } from '../../../common/constants/locale.constants';
import type { LocalDate } from './local-date';
import { localDateOf } from './time-zone';

const EN_DASH = '–';

const MONTHS_SHORT: Record<Locale, readonly string[]> = {
  [Locale.Ru]: [
    'янв',
    'фев',
    'мар',
    'апр',
    'мая',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
  ],
  [Locale.Uz]: [
    'yan',
    'fev',
    'mar',
    'apr',
    'may',
    'iyn',
    'iyl',
    'avg',
    'sen',
    'okt',
    'noy',
    'dek',
  ],
  [Locale.En]: [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ],
};

function withMonth(days: string, date: LocalDate, locale: Locale): string {
  const month = MONTHS_SHORT[locale][date.month - 1] ?? '';
  switch (locale) {
    case Locale.Ru:
      return `${days} ${month}`;
    case Locale.Uz:
      return `${days}-${month}`;
    case Locale.En:
      return `${month} ${days}`;
  }
}

/**
 * Даты сбора для писем и сообщений — так пользователь называет сбор (Q-61): «21–23 дек» ·
 * «21–23-dek» · «Dec 21–23», через границу месяца — «28 дек – 3 янв». Оба дня — дни сбора:
 * `endsAt` — полночь после последнего дня. Формат тот же, что `formatDateRange` в `@pm/i18n`.
 */
export function collectionPeriod(
  startsAt: Date,
  endsAt: Date,
  locale: Locale,
  timeZone: string,
): string {
  const first = localDateOf(startsAt, timeZone);
  const last = localDateOf(new Date(endsAt.getTime() - 1), timeZone);
  if (first.month !== last.month || first.year !== last.year) {
    return `${withMonth(String(first.day), first, locale)} ${EN_DASH} ${withMonth(String(last.day), last, locale)}`;
  }
  const days =
    first.day === last.day
      ? String(first.day)
      : `${String(first.day)}${EN_DASH}${String(last.day)}`;
  return withMonth(days, last, locale);
}
