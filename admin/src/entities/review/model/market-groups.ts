import type { ReviewStore } from "@/shared/api";

/** Что сотруднику разрешено в «Проверке»: править и передавать строки, утверждать маркет. */
export interface ReviewRights {
  edit: boolean;
  approve: boolean;
}

export type MarketGroup = "to_review" | "to_approve" | "at_operator" | "done";

type StoreState = Pick<ReviewStore, "status" | "sent_to_approval_at">;

/**
 * Группы списка маркетов по порядку: сверху — где ход этого сотрудника. Кто не утверждает, группы
 * «Ждут утверждения» не видит: переданный маркет для него — готов.
 */
export function marketGroups({ edit, approve }: ReviewRights): readonly MarketGroup[] {
  if (!approve) return ["to_review", "at_operator", "done"];
  return edit
    ? ["to_review", "to_approve", "at_operator", "done"]
    : ["to_approve", "to_review", "at_operator", "done"];
}

/**
 * Чей ход по маркету: собран и ждёт проверки строк → передан и ждёт утверждающего → ещё у
 * оператора (не начат, в работе, на доработке) → готово (утверждён или не собран по сроку).
 */
export function marketGroup(store: StoreState, can: Pick<ReviewRights, "approve">): MarketGroup {
  if (store.status === "approved" || store.status === "not_collected") return "done";
  if (store.sent_to_approval_at !== null) return can.approve ? "to_approve" : "done";
  return store.status === "collected" ? "to_review" : "at_operator";
}

/** Первый маркет, где у сотрудника есть работа: сначала проверка строк, затем утверждение. */
export function firstMarketToWork<Store extends StoreState>(
  stores: readonly Store[],
  can: ReviewRights,
): Store | null {
  const pick = (group: MarketGroup) => stores.find((store) => marketGroup(store, can) === group);
  return (
    (can.edit ? pick("to_review") : undefined) ??
    (can.approve ? pick("to_approve") : undefined) ??
    null
  );
}

/** Строка состояния маркета в списке: ключ текста и числа к нему. */
export type MarketNote =
  | { kind: "rows"; remarks: number; clean: number }
  | { kind: "collecting"; done: number; total: number }
  | { kind: "not_marked"; count: number }
  | { kind: "checked" | "rework" | "not_started" | "sent" | "approved" | "not_collected" };

/** Одна строка о маркете: что в нём осталось или кого он ждёт. */
export function marketNote(store: StoreState & Pick<ReviewStore, "rows">): MarketNote {
  const { rows } = store;
  if (store.status === "approved" || store.status === "not_collected") {
    return { kind: store.status };
  }
  if (store.sent_to_approval_at !== null) return { kind: "sent" };
  if (store.status === "rework" || store.status === "not_started") return { kind: store.status };
  if (store.status === "in_progress") {
    return { kind: "collecting", done: rows.total - rows.not_marked, total: rows.total };
  }
  const clean = rows.entered + rows.actual;
  if (rows.attention + clean > 0) return { kind: "rows", remarks: rows.attention, clean };
  // Не отмечено ничего — ждём оператора; отмечена часть — маркет можно передать без остальных (Q-68).
  return rows.not_marked > 0 && rows.not_marked === rows.total
    ? { kind: "not_marked", count: rows.not_marked }
    : { kind: "checked" };
}
