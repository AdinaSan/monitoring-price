/** Размер, вписанный в квадрат `max`×`max` с сохранением пропорций; меньшие снимки не увеличиваются. */
export function fitInside(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
