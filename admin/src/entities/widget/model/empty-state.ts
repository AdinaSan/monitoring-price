import { isApiError } from "@pm/api-client";
import { z } from "zod";
import type { PriceComparison, WidgetData } from "@/shared/api";

/** Причины пустого виджета: из ответа API и две, известные только интерфейсу. */
export type EmptyReason = NonNullable<WidgetData["empty_reason"]> | "needs_sku" | "no_access";

const FORBIDDEN = 403;
const foreignRegionSchema = z.object({ reason: z.literal("region_not_allowed") });

/** 403 из-за чужого региона в настройках виджета (например, права изменили после сохранения). */
export function isForeignRegion(error: unknown): boolean {
  return (
    isApiError(error) &&
    error.status === FORBIDDEN &&
    foreignRegionSchema.safeParse(error.details).success
  );
}

/** Ключи текстов: «сбора месяц назад нет» — не то же самое, что «сбор всего один». */
export function emptyStateKey(reason: EmptyReason, compare?: PriceComparison) {
  return reason === "no_earlier_collection" && compare === "month"
    ? ("no_month_collection" as const)
    : reason;
}

/** Где настройки не помогут: ждём данных от операторов. */
export const WAITING_REASONS: ReadonlySet<EmptyReason> = new Set(["no_visits"]);
