import type { OfficeUser, Permission, WaveWeek } from "../types";
import { requireUser, type MockContext } from "./context";
import { forbiddenError, HTTP, mockError, notFoundError } from "./errors";
import type { MockTask, MockWave, MonitoringWorld } from "./monitoring-types";
import { permissionsOf } from "./permissions";

/** «Сегодня» мока для срока волн: как у остальных сидов (`MOCK_NOW_ISO`), а не часы браузера. */
export const MONITORING_NOW_MS = Date.parse("2026-12-06T09:00:00.000Z");

export interface WeekQuery {
  wave_id?: string;
  iso_year?: number;
  number?: number;
  region_id?: string;
}

/** Текущий сотрудник с нужным правом по матрице; иначе 403 с перечнем прав. */
export function requireAccess(ctx: MockContext, permission: Permission): OfficeUser {
  const { user } = requireUser(ctx);
  if (!permissionsOf(user.role).includes(permission)) throw forbiddenError([permission]);
  return user;
}

export function regionNotAllowed() {
  return mockError(
    HTTP.forbidden,
    "FORBIDDEN",
    {
      ru: "Этот регион вам недоступен.",
      uz: "Bu hudud sizga mavjud emas.",
      en: "This region is not available to you.",
    },
    { reason: "region_not_allowed" },
  );
}

export function inScope(user: OfficeUser, regionId: string): boolean {
  return user.all_regions || user.regions.some((region) => region.id === regionId);
}

/** Задания в зоне видимости сотрудника; запрошенный регион вне зоны — 403 `region_not_allowed`. */
export function visibleTasks(
  world: MonitoringWorld,
  user: OfficeUser,
  regionId?: string,
): MockTask[] {
  if (regionId !== undefined && !inScope(user, regionId)) throw regionNotAllowed();
  return world.tasks.filter(
    (task) =>
      inScope(user, task.regionId) && (regionId === undefined || task.regionId === regionId),
  );
}

export interface WeekKey {
  isoYear: number;
  number: number;
}

const byWeekDesc = (a: WeekKey, b: WeekKey) => b.isoYear - a.isoYear || b.number - a.number;

/**
 * Неделя выбора: `wave_id` → неделя этой волны, `iso_year` + `number` → такая неделя, иначе последняя
 * неделя с видимыми заданиями. `null` — видимых волн нет; неизвестная волна или неделя — 404.
 */
export function selectWeek(
  world: MonitoringWorld,
  tasks: readonly MockTask[],
  query: WeekQuery,
): WeekKey | null {
  const visibleWaveIds = new Set(tasks.map((task) => task.waveId));
  const visible = world.waves.filter((wave) => visibleWaveIds.has(wave.id));
  if (query.wave_id !== undefined) {
    const wave = visible.find((item) => item.id === query.wave_id);
    if (!wave) throw notFoundError();
    return { isoYear: wave.isoYear, number: wave.number };
  }
  if (query.iso_year !== undefined && query.number !== undefined) {
    const found = visible.find(
      (wave) => wave.isoYear === query.iso_year && wave.number === query.number,
    );
    if (!found) throw notFoundError();
    return { isoYear: found.isoYear, number: found.number };
  }
  const latest = [...visible].sort(byWeekDesc)[0];
  return latest ? { isoYear: latest.isoYear, number: latest.number } : null;
}

/** Волны недели, у которых есть видимые задания. */
export function wavesOfWeek(
  world: MonitoringWorld,
  tasks: readonly MockTask[],
  week: WeekKey,
): MockWave[] {
  const ids = new Set(tasks.map((task) => task.waveId));
  return world.waves
    .filter(
      (wave) => ids.has(wave.id) && wave.isoYear === week.isoYear && wave.number === week.number,
    )
    .sort(
      (a, b) =>
        a.basket.code.localeCompare(b.basket.code) ||
        Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
}

/** `WaveWeek`: границы недели — от самого раннего старта до самого позднего срока. */
export function toWaveWeek(week: WeekKey, waves: readonly MockWave[]): WaveWeek {
  const starts = waves.map((wave) => Date.parse(wave.startsAt)).sort((a, b) => a - b);
  const ends = waves.map((wave) => Date.parse(wave.endsAt)).sort((a, b) => a - b);
  const first = starts[0];
  const last = ends.at(-1);
  return {
    iso_year: week.isoYear,
    number: week.number,
    starts_at: first === undefined ? null : new Date(first).toISOString(),
    ends_at: last === undefined ? null : new Date(last).toISOString(),
    waves: waves.map((wave) => ({
      id: wave.id,
      basket: wave.basket,
      starts_at: new Date(wave.startsAt).toISOString(),
      ends_at: new Date(wave.endsAt).toISOString(),
      status: wave.status,
    })),
  };
}

export const byStore = (a: MockTask, b: MockTask) =>
  a.store.chain_name.localeCompare(b.store.chain_name, "ru") ||
  a.store.name.localeCompare(b.store.name, "ru");
