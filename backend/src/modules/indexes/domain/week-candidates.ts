import { type IndexWave, WaveSource } from './index-wave';

/**
 * Варианты недели корзины, от последнего сбора к раннему: один собранный сбор и все загруженные из
 * Excel (они по одному на регион и друг друга не дублируют). Собранных нет — только загруженные.
 */
export function weekCandidates(members: readonly IndexWave[]): IndexWave[][] {
  const imported = members.filter(
    (wave) => wave.source === WaveSource.Imported,
  );
  const collected = members
    .filter((wave) => wave.source === WaveSource.Collected)
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return collected.length === 0
    ? [imported]
    : collected.map((wave) => [wave, ...imported]);
}

/** Собранный сбор недели; недели только из Excel — её загруженный сбор, если он один. */
export function shownWave(waves: readonly IndexWave[]): IndexWave | undefined {
  const collected = waves.find((wave) => wave.source === WaveSource.Collected);
  return collected ?? (waves.length === 1 ? waves[0] : undefined);
}
