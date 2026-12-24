import { addDays, type IsoWeek, isoWeekOf, type LocalDate } from './local-date';
import {
  firstStartAfter,
  latestStartOnOrBefore,
  type ScheduleRule,
} from './schedule-rules';
import { localDateOf, startOfLocalDay } from './time-zone';

/**
 * Окно волны (сбора): старт, срок и ISO-неделя даты старта — признак для отчётов (Q-07).
 * Срок — N местных суток от дня старта (Q-08): волна пн 00:00 со сроком 3 дня
 * закрывается в чт 00:00, собирают пн, вт и ср.
 */
export interface WaveWindow extends IsoWeek {
  readonly startDate: LocalDate;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/** Последняя по старту волна корзины: якорь двухнедельного цикла и проверка «период уже собирают». */
export interface LastWave {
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

/** У периода расписания уже есть сбор: плановый или запущенный вручную после его старта. */
function isCovered(window: WaveWindow, lastWave: LastWave | null): boolean {
  return lastWave !== null && lastWave.startsAt >= window.startsAt;
}

/**
 * Волна, которую нужно создать в момент `now`, или null. Текущий период расписания ещё без
 * волны и срок сбора не истёк. Пропущенный старт (сервер лежал, корзину завели среди недели)
 * догоняется, пока окно сбора открыто; после срока период пропускается — его можно создать
 * вручную. Сбор, запущенный вручную до планового старта, плановый не отменяет: в одну неделю
 * их может быть несколько. Повторы безопасны: генератор идемпотентен по (корзина, старт).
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
  if (isCovered(window, input.lastWave) || now >= window.endsAt) {
    return null;
  }
  return window;
}

/**
 * Превью ближайшей волны для экрана корзины; null — по расписанию волн больше не будет
 * (разовая волна создана или её даты прошли).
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
  const start = firstStartAfter(
    input.rule,
    localDateOf(now, timeZone),
    anchorOf(input, timeZone),
  );
  return start === null
    ? null
    : {
        window: scheduledWindow(start, input.collectionDays, timeZone),
        dueNow: false,
      };
}
