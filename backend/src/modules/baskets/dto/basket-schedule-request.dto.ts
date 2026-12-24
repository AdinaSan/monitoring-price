import { z } from 'zod';
import { BasketFrequency } from '../../../common/enums';
import { daysInclusive, parseLocalDate } from '../../waves/schedule/local-date';
import { BASKET_LIMITS, REPEAT_PERIOD_DAYS } from '../baskets.constants';
import { BasketFrequencySchema } from './basket.dto';

/** Коды ошибок полей расписания (`details.fields[].message`, ответ 422). */
export enum ScheduleFieldError {
  /** Нет ни даты начала, ни дня недели (разовой волне нужна дата). */
  StartRequired = 'start_required',
  /** Дата окончания без даты начала. */
  EndWithoutStart = 'end_without_start',
  /** Окончание раньше начала. */
  EndBeforeStart = 'end_before_start',
  /** Сбор длиннее периода повтора: следующая волна началась бы раньше конца этой. */
  LongerThanPeriod = 'longer_than_period',
}

export const PutBasketScheduleRequestSchema = z
  .object({
    frequency: BasketFrequencySchema,
    start_date: z.iso.date().optional().meta({
      description:
        'Дата начала первой волны (Asia/Tashkent, старт в 00:00). От неё отсчитываются повторы. Обязательна для `once`. Задана — `start_weekday` не нужен и вычисляется сам.',
      example: '2026-12-28',
    }),
    end_date: z.iso
      .date()
      .optional()
      .meta({
        description: `Последний день сбора первой волны **включительно**; только вместе с \`start_date\`. Длительность та же у всех повторов: не больше ${REPEAT_PERIOD_DAYS[BasketFrequency.Week]} дней для \`week\`, ${REPEAT_PERIOD_DAYS[BasketFrequency.TwoWeeks]} для \`two_weeks\`, ${REPEAT_PERIOD_DAYS[BasketFrequency.Month]} для \`month\`, ${REPEAT_PERIOD_DAYS[BasketFrequency.Once]} для \`once\`. Не передан — срок из \`collection_days\` или параметров системы.`,
        example: '2026-12-30',
      }),
    start_weekday: z.int().min(1).max(7).optional().meta({
      description:
        'День старта, ISO: 1 — понедельник … 7 — воскресенье. Для расписания без даты начала (тогда обязателен).',
      example: 1,
    }),
    collection_days: z
      .int()
      .positive()
      .max(BASKET_LIMITS.COLLECTION_DAYS_MAX)
      .optional()
      .meta({
        description: `Срок сбора, суток (1–${BASKET_LIMITS.COLLECTION_DAYS_MAX}). Не нужен, если передан \`end_date\`. Не передан — значение по умолчанию для частоты из параметров системы (3/5/7, Q-08) на момент сохранения.`,
        example: 3,
      }),
    is_active: z.boolean().default(true).meta({
      description: 'Включено ли расписание (по умолчанию `true`).',
      example: true,
    }),
  })
  .superRefine((value, ctx) => {
    const fail = (path: string, message: ScheduleFieldError): void => {
      ctx.addIssue({ code: 'custom', path: [path], message });
    };
    if (value.start_date === undefined) {
      if (value.end_date !== undefined) {
        fail('start_date', ScheduleFieldError.EndWithoutStart);
      } else if (
        value.frequency === BasketFrequency.Once ||
        value.start_weekday === undefined
      ) {
        fail('start_date', ScheduleFieldError.StartRequired);
      }
      return;
    }
    if (value.end_date === undefined) {
      return;
    }
    const days = daysInclusive(
      parseLocalDate(value.start_date),
      parseLocalDate(value.end_date),
    );
    if (days < 1) {
      fail('end_date', ScheduleFieldError.EndBeforeStart);
    } else if (days > REPEAT_PERIOD_DAYS[value.frequency]) {
      fail('end_date', ScheduleFieldError.LongerThanPeriod);
    }
  })
  .meta({
    id: 'PutBasketScheduleRequest',
    description:
      'Сроки волн корзины целиком (создаёт или заменяет): даты первой волны и повтор. Действует со следующей волны. Ошибки полей: `start_required`, `end_without_start`, `end_before_start`, `longer_than_period`.',
  });

export type PutBasketScheduleRequest = z.infer<
  typeof PutBasketScheduleRequestSchema
>;
