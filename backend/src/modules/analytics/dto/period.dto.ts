import { z } from 'zod';
import { ISO_WEEK } from '../../../database/schema/constraints';
import { PERIOD_WEEKS, type WeekRef } from '../domain/period-weeks';

/** Query-поле «последние N недель» (BE-7.03, BE-7.04). */
export const PeriodWeeksField = {
  weeks: z.coerce
    .number()
    .int()
    .min(PERIOD_WEEKS.min)
    .max(PERIOD_WEEKS.max)
    .default(PERIOD_WEEKS.default)
    .meta({
      description: `Период — последние N недель (${PERIOD_WEEKS.min}–${PERIOD_WEEKS.max}, по умолчанию ${PERIOD_WEEKS.default}), считая от старта самой поздней видимой волны (с учётом региона и корзины): волны со стартом в (последний старт − N × 7 дней, последний старт]. Относительный период: сохранённый виджет «едет» вместе с новыми волнами.`,
      example: PERIOD_WEEKS.default,
    }),
} as const;

export const WeekRefSchema = z
  .object({
    iso_year: z
      .int()
      .meta({ description: 'ISO-год недели старта волны.', example: 2026 }),
    number: z.int().min(ISO_WEEK.min).max(ISO_WEEK.max).meta({
      description: 'Номер волны = ISO-неделя старта (Q-07).',
      example: 51,
    }),
    starts_at: z.iso.datetime({ offset: true }).meta({
      description: 'Самый ранний старт волн этой недели.',
      example: '2026-12-13T19:00:00.000Z',
    }),
  })
  .meta({
    id: 'AnalyticsWeek',
    description: 'Неделя (волна) на оси графика или в периоде акции.',
  });

export type WeekRefDto = z.infer<typeof WeekRefSchema>;

export function toWeekRefDto(week: WeekRef): WeekRefDto {
  return {
    iso_year: week.isoYear,
    number: week.number,
    starts_at: week.startsAt.toISOString(),
  };
}
