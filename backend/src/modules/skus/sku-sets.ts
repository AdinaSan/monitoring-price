import { SkuSet } from '../../common/enums';

/** Чистые функции наборов SKU (Q-61): порядок, сравнение, сводка изменений загрузки. */

export const SKU_SETS: readonly SkuSet[] = Object.values(SkuSet);

/** Без повторов, в порядке enum: одинаковые наборы сравниваются и показываются одинаково. */
export function sortSkuSets(sets: readonly SkuSet[]): SkuSet[] {
  return SKU_SETS.filter((set) => sets.includes(set));
}

export function sameSkuSets(
  left: readonly SkuSet[],
  right: readonly SkuSet[],
): boolean {
  return sortSkuSets(left).join() === sortSkuSets(right).join();
}

/** Наборы одной строки загрузки до и после применения. */
export interface SkuSetsChange {
  readonly before: readonly SkuSet[];
  readonly after: readonly SkuSet[];
}

export interface SkuSetCounts {
  readonly set: SkuSet;
  /** Сколько SKU добавится в набор. */
  readonly added: number;
  /** Сколько SKU уйдёт из набора. */
  readonly removed: number;
  /** Сколько SKU файла были в наборе и останутся. */
  readonly kept: number;
}

/** «KVI: добавится 12, уйдёт 3» — по каждому набору. */
export function countSetChanges(
  changes: readonly SkuSetsChange[],
): SkuSetCounts[] {
  return SKU_SETS.map((set) => {
    const count = (before: boolean, after: boolean) =>
      changes.filter(
        (change) =>
          change.before.includes(set) === before &&
          change.after.includes(set) === after,
      ).length;
    return {
      set,
      added: count(false, true),
      removed: count(true, false),
      kept: count(true, true),
    };
  });
}
