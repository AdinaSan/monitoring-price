import type { LocalDate } from './local-date';

/**
 * Переход «момент ↔ местная дата» в часовом поясе IANA (`APP_TZ`) через Intl, без библиотек.
 * Asia/Tashkent живёт без перехода на летнее время (UTC+5), но расчёт годится для любого пояса:
 * смещение берётся на конкретный момент.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

export interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Часы и дата на стене в поясе `timeZone` для момента `instant`. */
export function wallClockOf(instant: Date, timeZone: string): WallClock {
  const values = new Map<string, number>();
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    values.set(part.type, Number(part.value));
  }
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    values.get(type) ?? 0;
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  };
}

/** Смещение пояса относительно UTC в момент `instant`, мс (Ташкент: +5 ч). */
function offsetMs(instant: Date, timeZone: string): number {
  const wall = wallClockOf(instant, timeZone);
  const asUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
  );
  const wholeSeconds = instant.getTime() - instant.getUTCMilliseconds();
  return asUtc - wholeSeconds;
}

/** Местная дата момента `instant`. */
export function localDateOf(instant: Date, timeZone: string): LocalDate {
  const { year, month, day } = wallClockOf(instant, timeZone);
  return { year, month, day };
}

/** Момент начала местных суток `date` (00:00 по `timeZone`). */
export function startOfLocalDay(date: LocalDate, timeZone: string): Date {
  const utcMidnight = Date.UTC(date.year, date.month - 1, date.day);
  const firstGuess = utcMidnight - offsetMs(new Date(utcMidnight), timeZone);
  // Второй проход — если между догадкой и ответом сменилось смещение (переход на летнее время).
  const corrected = utcMidnight - offsetMs(new Date(firstGuess), timeZone);
  return new Date(corrected);
}
