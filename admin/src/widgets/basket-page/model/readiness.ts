import type { Basket } from "@/shared/api";

/** Части корзины, которые открываются со страницы («Что» меняется в окне). */
export const PARTS = ["what", "where", "who", "when"] as const;
export type Part = (typeof PARTS)[number];

export interface ReadinessStep {
  id: "version" | "competitors" | "stores" | "operators" | "schedule";
  part: Part;
  done: boolean;
}

/** Что должно быть заполнено, чтобы сборы начались. Сам запуск сюда не входит: о нём говорит плашка черновика. */
export function readinessSteps(basket: Basket): readonly ReadinessStep[] {
  // Сети привязанных маркетов не в конкурентах: сбор создать не из чего, хотя маркеты есть.
  const missingChains =
    basket.collectable_stores_count === 0 && basket.uncollected_chains.length > 0;
  return [
    { id: "version", part: "what", done: basket.active_version !== null },
    {
      id: "competitors",
      part: "where",
      done: basket.competitors_count > 0 && !missingChains,
    },
    {
      id: "stores",
      part: "where",
      done: basket.collectable_stores_count > 0 || missingChains,
    },
    { id: "operators", part: "who", done: basket.operators.length > 0 },
    { id: "schedule", part: "when", done: basket.schedule !== null },
  ];
}
