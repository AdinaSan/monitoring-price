import type { ReviewRow, ReviewStore } from "@/shared/api";
import type { ReviewRights } from "./market-groups";
import { groupRows, isClean, isOpenRemark } from "./review-groups";

/** Шаги проверки маркета: разобрать замечания → принять остальное → передать или утвердить. */
export const REVIEW_STEPS = ["remarks", "clean", "result"] as const;
export type ReviewStep = (typeof REVIEW_STEPS)[number];

export function isReviewStep(value: string | null): value is ReviewStep {
  return REVIEW_STEPS.some((step) => step === value);
}

type RowState = Pick<ReviewRow, "status" | "warnings">;
type StoreState = Pick<
  ReviewStore,
  "status" | "sent_to_approval_at" | "send_block" | "approve_block"
>;

/** Строки маркета, разложенные по шагам; порядок — как в корзине. */
export interface StepRows<Row extends RowState> {
  /** Шаг 1: с замечанием системы и возвращённые оператору. */
  remarks: Row[];
  /** Шаг 1: ещё не решены офисом. */
  openRemarks: Row[];
  /** Возвращены оператору и ждут его. */
  waiting: Row[];
  /** Шаг 2: без замечаний. */
  clean: Row[];
  /** Шаг 2: ещё не приняты. */
  toAccept: Row[];
  /** Приняты офисом (на любом шаге). */
  accepted: Row[];
  notMarked: Row[];
}

export function stepRows<Row extends RowState>(rows: readonly Row[]): StepRows<Row> {
  const groups = groupRows(rows);
  const inRemarks = new Set([...groups.attention, ...groups.rework]);
  return {
    remarks: rows.filter((row) => inRemarks.has(row)),
    openRemarks: groups.attention.filter(isOpenRemark),
    waiting: groups.rework,
    clean: groups.clean,
    toAccept: groups.clean.filter(isClean),
    accepted: rows.filter((row) => row.status === "office_checked"),
    notMarked: groups.notMarked,
  };
}

/** Строки маркета можно менять: есть право, маркет не передан и не утверждён. */
export function isEditable(store: StoreState, can: ReviewRights): boolean {
  return can.edit && store.sent_to_approval_at === null && store.status !== "approved";
}

/** Первый шаг, где есть работа. Нечего решать и принимать (или только просмотр) — «Итог». */
export function firstStep(rows: StepRows<RowState>, editable: boolean): ReviewStep {
  if (!editable) return "result";
  if (rows.openRemarks.length > 0) return "remarks";
  return rows.toAccept.length > 0 ? "clean" : "result";
}

/**
 * Чем заканчивается проверка маркета — главное действие шага «Итог» или причина, почему его нет.
 * Что разрешено, решает сервер (`send_block`, `approve_block`); экран добавляет числа и, как и
 * раньше, просит сначала закончить свои строки.
 */
export type ReviewOutcome =
  /** Главное действие доступно. */
  | { kind: "approve" | "send" }
  /** Дальше ничего делать не нужно или нельзя: только факт. */
  | { kind: "approved" | "sent" | "four_eyes" | "not_collected" | "view_only" | "collecting" }
  /** Чего ждём. `closed` — сбор закрыт, оператор уже ничего не внесёт. */
  | { kind: "not_marked"; count: number; closed: boolean }
  | { kind: "rework"; count: number; closed: boolean }
  /** Осталась своя работа на шагах 1 и 2. */
  | { kind: "remarks" | "clean"; count: number };

interface OutcomeInput {
  store: StoreState;
  rows: StepRows<RowState>;
  can: ReviewRights;
  /** Срок сбора прошёл: взять маркет оператор уже не может. */
  closed: boolean;
}

export function reviewOutcome({ store, rows, can, closed }: OutcomeInput): ReviewOutcome {
  if (store.status === "approved" || store.status === "not_collected") {
    return { kind: store.status };
  }
  if (store.sent_to_approval_at !== null) {
    if (!can.approve) return { kind: "sent" };
    if (store.approve_block === null) return { kind: "approve" };
    return { kind: store.approve_block === "four_eyes" ? "four_eyes" : "sent" };
  }
  if (!can.edit) return { kind: "view_only" };
  const rework = { kind: "rework", count: rows.waiting.length, closed } as const;
  switch (store.send_block) {
    case "already_sent":
      return { kind: "sent" };
    case "not_collected":
      return store.status === "rework" ? rework : { kind: "collecting" };
    case "rows_not_marked":
      return { kind: "not_marked", count: rows.notMarked.length, closed };
    case "rows_in_rework":
      return rework;
    case "rows_need_attention":
      return { kind: "remarks", count: rows.openRemarks.length };
    case null:
      break;
  }
  if (rows.openRemarks.length > 0) return { kind: "remarks", count: rows.openRemarks.length };
  if (rows.toAccept.length > 0) return { kind: "clean", count: rows.toAccept.length };
  // Суперадмин утверждает готовый маркет сразу: сервер отдаёт ему `approve_block = null` (Q-62).
  return { kind: can.approve && store.approve_block === null ? "approve" : "send" };
}

export interface StepState {
  done: boolean;
  /** Сколько строк ждут решения офиса. */
  count: number;
}

/** Галочки и счётчики шагов. Пока оператор ничего не внёс, первые шаги не «готовы», а пусты. */
export function stepStates(
  rows: StepRows<RowState>,
  outcome: ReviewOutcome,
): Record<ReviewStep, StepState> {
  const started = rows.remarks.length + rows.clean.length > 0;
  const own = (open: number, waiting = 0) => ({
    done: started && open + waiting === 0,
    count: open,
  });
  return {
    remarks: own(rows.openRemarks.length, rows.waiting.length),
    clean: own(rows.toAccept.length),
    result: {
      done: outcome.kind === "approved" || outcome.kind === "sent" || outcome.kind === "four_eyes",
      count: 0,
    },
  };
}
