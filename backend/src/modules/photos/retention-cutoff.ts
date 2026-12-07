/**
 * Граница хранения фото: тот же момент N календарных месяцев назад (UTC). Если такого дня
 * в месяце нет (31 марта − 1 месяц), берём последний день месяца — фото не удалится раньше срока.
 */
export function retentionCutoff(now: Date, months: number): Date {
  const target = new Date(now.getTime());
  const day = now.getUTCDate();
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}
