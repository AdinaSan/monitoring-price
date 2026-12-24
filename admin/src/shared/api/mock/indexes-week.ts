import { usable, type CalcMode } from "./indexes-calc";
import type { IndexRow, MockIndexWave } from "./indexes-state";

/** Неделя корзины: сборы, по которым считаются индексы, и строки этих сборов. */
export interface MockWeek {
  waves: MockIndexWave[];
  rows: IndexRow[];
  /** Один сбор, которым подписано значение; `null` — несколько загруженных из Excel по регионам. */
  shown: MockIndexWave | null;
}

/**
 * Правило бэкенда: собранных сборов за неделю несколько — берётся последний по старту, где есть цена,
 * вошедшая в PI (официальный — в утверждённых маркетах, черновик — любая); цен нет — последний начатый.
 * Загруженные из Excel входят все.
 */
export function representWeek(
  members: readonly MockIndexWave[],
  mode: CalcMode,
  rowsOf: (source: MockIndexWave) => IndexRow[],
): MockWeek {
  const imported = members.filter((item) => item.wave.source === "imported");
  const collected = members
    .filter((item) => item.wave.source === "collected")
    .sort((a, b) => Date.parse(b.wave.starts_at) - Date.parse(a.wave.starts_at));
  const anyMatch = { ...mode, exactOnly: false };
  const representative =
    collected.find((item) => rowsOf(item).some((row) => usable(row, anyMatch))) ?? collected[0];
  const waves = representative ? [representative, ...imported] : imported;
  return {
    waves,
    rows: waves.flatMap(rowsOf),
    shown: representative ?? (imported.length === 1 ? (imported[0] ?? null) : null),
  };
}
