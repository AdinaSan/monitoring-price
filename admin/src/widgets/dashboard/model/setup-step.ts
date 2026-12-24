import type { Basket } from "@/shared/api";

export type SetupStepKind = "baskets" | "version" | "competitors" | "stores" | "schedule";

/** Чего не хватает, чтобы сбор начался: шаг и корзина, в которой его закончить (`null` — корзин нет). */
export interface SetupStep {
  kind: SetupStepKind;
  basket: Pick<Basket, "id" | "name"> | null;
}

/** Операторы — не помеха: без них маркеты сбора свободны, их берёт любой оператор региона. */
function missingStep(basket: Basket): SetupStepKind | null {
  if (basket.active_version === null) return "version";
  if (basket.competitors_count === 0) return "competitors";
  if (basket.collectable_stores_count === 0) return "stores";
  return basket.schedule?.is_active ? null : "schedule";
}

/** Первый незаконченный шаг настройки. Хотя бы одна корзина готова — `null`: сбор начнётся сам по расписанию. */
export function setupStep(baskets: readonly Basket[]): SetupStep | null {
  const [first] = baskets;
  if (!first) return { kind: "baskets", basket: null };
  const steps = baskets.map((basket) => ({ kind: missingStep(basket), basket }));
  if (steps.some((step) => step.kind === null)) return null;
  return { kind: missingStep(first) ?? "schedule", basket: first };
}
