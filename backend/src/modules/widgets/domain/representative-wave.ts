/**
 * В одной неделе у корзины может быть несколько сборов. Когда виджету нужен один из них, берём
 * последний по старту, в котором уже есть данные; данных нет ни в одном — последний по старту.
 */
export function representativeWave<W extends { id: string; startsAt: Date }>(
  waves: readonly W[],
  withData: ReadonlySet<string>,
): W | undefined {
  const latestFirst = [...waves].sort(
    (a, b) =>
      b.startsAt.getTime() - a.startsAt.getTime() || b.id.localeCompare(a.id),
  );
  return latestFirst.find((wave) => withData.has(wave.id)) ?? latestFirst[0];
}

/** По одному представительному сбору на каждую корзину. */
export function representativeWaves<
  W extends { id: string; startsAt: Date; basket: { id: string } },
>(waves: readonly W[], withData: ReadonlySet<string>): W[] {
  const byBasket = new Map<string, W[]>();
  for (const wave of waves) {
    byBasket.set(wave.basket.id, [
      ...(byBasket.get(wave.basket.id) ?? []),
      wave,
    ]);
  }
  return [...byBasket.values()].flatMap((group) => {
    const wave = representativeWave(group, withData);
    return wave === undefined ? [] : [wave];
  });
}
