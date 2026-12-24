import { addDays, type IsoWeek, isoWeekOf, type LocalDate } from './local-date';
import {
  firstStartAfter,
  latestStartOnOrBefore,
  type ScheduleRule,
} from './schedule-rules';
import { localDateOf, startOfLocalDay } from './time-zone';

/**
 * Окно волны: старт, срок сбора и номер (Q-07: ISO-неделя даты старта + ISO-год).
 * Срок — N местных суток от дня старта (Q-08): волна пн 00:00 со сроком 3 дня
 * закрывается в чт 00:00, собирают пн, вт и ср.
 */
export interface WaveWindow extends IsoWeek {
  readonly startDate: LocalDate;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/** Последняя волна корзины: якорь двухнедельного цикла и проверка «эта неделя уже есть». */
export interface LastWave extends IsoWeek {
  readonly startsAt: Date;
}

export interface PlanningInput {
  readonly rule: ScheduleRule;
  readonly collectionDays: number;
  readonly lastWave: LastWave | null;
}

export interface SchedulePreview {
  /** Окно ближайшей волны: текущего периода, если она ещё не создана, иначе следующего. */
  readonly window: WaveWindow;
  /** Волна текущего периода ещё не создана и её срок не истёк — появится на ближайшем тике. */
  readonly dueNow: boolean;
}

/** Окно плановой волны, стартующей в 00:00 местного дня `startDate`. */
export function scheduledWindow(
  startDate: LocalDate,
  collectionDays: number,
  timeZone: string,
): WaveWindow {
  return {
    ...isoWeekOf(startDate),
    startDate,
    startsAt: startOfLocalDay(startDate, timeZone),
    endsAt: startOfLocalDay(addDays(startDate, collectionDays), timeZone),
  };
}

/** Окно ручной волны («Создать сейчас»): старт — сейчас, срок — N суток от сегодняшнего дня. */
export function manualWindow(
  now: Date,
  collectionDays: number,
  timeZone: string,
): WaveWindow {
  const today = localDateOf(now, timeZone);
  return {
    ...scheduledWindow(today, collectionDays, timeZone),
    startsAt: now,
  };
}

function anchorOf(input: PlanningInput, timeZone: string): LocalDate | null {
  return input.lastWave === null
    ? null
    : localDateOf(input.lastWave.startsAt, timeZone);
}

function sameWeek(a: IsoWeek, b: IsoWeek | null): boolean {
  return b !== null && a.isoYear === b.isoYear && a.week === b.week;
}

/**
 * Волна, которую нужно создать в момент `now`, или null. Текущий период расписания ещё без
 * волны и срок сбора не истёк. Пропущенный старт (сервер лежал, корзину завели среди недели)
 * догоняется, пока окно сбора открыто; после срока период пропускается — его можно создать
 * вручную. Повторы безопасны: генератор идемпотентен по (корзина, ISO-год, неделя).
 */
export function dueWindow(
  input: PlanningInput,
  now: Date,
  timeZone: string,
): WaveWindow | null {
  const today = localDateOf(now, timeZone);
  const start = latestStartOnOrBefore(
    input.rule,
    today,
    anchorOf(input, timeZone),
  );
  if (start === null) {
    return null;
  }
  const window = scheduledWindow(start, input.collectionDays, timeZone);
  if (sameWeek(window, input.lastWave) || now >= window.endsAt) {
    return null;
  }
  return window;
}

/**
 * Превью ближайшей волны для экрана корзины; null — по расписанию волн больше не будет
 * (разовая волна создана или её даты прошли). Старт на неделе, где волна уже есть,
 * пропускается: на ISO-неделю у корзины одна волна.
 */
export function previewWindow(
  input: PlanningInput,
  now: Date,
  timeZone: string,
): SchedulePreview | null {
  const due = dueWindow(input, now, timeZone);
  if (due !== null) {
    return { window: due, dueNow: true };
  }
  const anchor = anchorOf(input, timeZone);
  let start = firstStartAfter(input.rule, localDateOf(now, timeZone), anchor);
  if (start !== null && sameWeek(isoWeekOf(start), input.lastWave)) {
    start = firstStartAfter(input.rule, start, anchor);
  }
  return start === null
    ? null
    : {
        window: scheduledWindow(start, input.collectionDays, timeZone),
        dueNow: false,
      };
}
