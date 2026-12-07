import type { TFunction } from "i18next";
import { z } from "zod";
import {
  COLLECTION_DAYS_MAX,
  FREQUENCIES,
  ISO_WEEKDAYS,
  type Basket,
  type Frequency,
  type PutBasketScheduleRequest,
} from "@/shared/api";

const INTEGER = /^\d+$/;
const DEFAULT_FREQUENCY: Frequency = "week";
const MONDAY = 1;

/** Поля формы расписания; число суток и день недели — строки, как в полях ввода. */
export function scheduleSchema(t: TFunction) {
  return z.object({
    frequency: z.enum(FREQUENCIES),
    weekday: z.string(),
    days: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === "" ||
          (INTEGER.test(value) && Number(value) >= 1 && Number(value) <= COLLECTION_DAYS_MAX),
        t("baskets.err_days"),
      ),
    active: z.boolean(),
  });
}

export type ScheduleFormValues = z.infer<ReturnType<typeof scheduleSchema>>;

export function scheduleToValues(basket: Basket): ScheduleFormValues {
  const schedule = basket.schedule;
  return {
    frequency: schedule?.frequency ?? DEFAULT_FREQUENCY,
    weekday: String(schedule?.start_weekday ?? MONDAY),
    days: schedule ? String(schedule.collection_days) : "",
    active: schedule?.is_active ?? true,
  };
}

/** Пустой срок сбора не передаётся: сервер возьмёт параметр системы для частоты (Q-08). */
export function valuesToRequest(values: ScheduleFormValues): PutBasketScheduleRequest {
  const weekday = ISO_WEEKDAYS.find((day) => String(day) === values.weekday) ?? MONDAY;
  return {
    frequency: values.frequency,
    start_weekday: weekday,
    is_active: values.active,
    ...(values.days === "" ? {} : { collection_days: Number(values.days) }),
  };
}
