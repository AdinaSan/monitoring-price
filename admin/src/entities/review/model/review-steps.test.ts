import { describe, expect, it } from "vitest";
import type { ReviewRow } from "@/shared/api";
import { firstStep, isEditable, reviewOutcome, stepRows, stepStates } from "./review-steps";
import { wasCorrected } from "./row-correction";

type Outcome = Parameters<typeof reviewOutcome>[0];
type Row = Pick<ReviewRow, "status" | "warnings">;

const row = (status: Row["status"], remark = false): Row => ({
  status,
  warnings: remark ? ["price_deviation"] : [],
});
const FLAGGED = row("attention", true);
const CLEAN = row("entered");
const CHECKED = row("office_checked");
const FIXED = row("office_checked", true);
const RETURNED = row("rework", true);
const UNMARKED = row("not_marked");

const MANAGER = { edit: true, approve: false };
const APPROVER = { edit: false, approve: true };
const SUPER = { edit: true, approve: true };
const SENT = "2026-12-24T10:00:00Z";

const collected: Outcome["store"] = {
  status: "collected",
  sent_to_approval_at: null,
  send_block: null,
  approve_block: "not_sent",
};
const outcome = (
  rows: readonly Row[],
  store: Partial<Outcome["store"]> = {},
  can = MANAGER,
  closed = false,
) => reviewOutcome({ store: { ...collected, ...store }, rows: stepRows(rows), can, closed });

describe("строки по шагам", () => {
  it("замечания и возвращённые — на первом шаге, остальные отмеченные — на втором", () => {
    const steps = stepRows([CLEAN, FLAGGED, FIXED, RETURNED, row("rework"), CHECKED, UNMARKED]);
    expect(steps.remarks).toHaveLength(4);
    expect(steps.openRemarks).toEqual([FLAGGED]);
    expect(steps.waiting).toHaveLength(2);
    expect(steps.clean).toEqual([CLEAN, CHECKED]);
    expect(steps.toAccept).toEqual([CLEAN]);
    expect(steps.accepted).toEqual([FIXED, CHECKED]);
    expect(steps.notMarked).toEqual([UNMARKED]);
  });
});

describe("первый шаг, где есть работа", () => {
  it("замечания → без замечаний → итог", () => {
    expect(firstStep(stepRows([FLAGGED, CLEAN]), true)).toBe("remarks");
    expect(firstStep(stepRows([FIXED, CLEAN]), true)).toBe("clean");
    expect(firstStep(stepRows([FIXED, CHECKED, UNMARKED]), true)).toBe("result");
  });

  it("строки у оператора не держат на первом шаге; только просмотр открывает «Итог»", () => {
    expect(firstStep(stepRows([RETURNED, CLEAN]), true)).toBe("clean");
    expect(firstStep(stepRows([FLAGGED, CLEAN]), false)).toBe("result");
  });

  it("менять строки нельзя без права, после передачи и после утверждения", () => {
    expect(isEditable(collected, MANAGER)).toBe(true);
    expect(isEditable(collected, APPROVER)).toBe(false);
    expect(isEditable({ ...collected, sent_to_approval_at: SENT }, MANAGER)).toBe(false);
    expect(isEditable({ ...collected, status: "approved" }, MANAGER)).toBe(false);
  });
});

describe("чем заканчивается проверка маркета", () => {
  it("всё проверено: менеджер передаёт, суперадмин утверждает сразу", () => {
    expect(outcome([CHECKED])).toEqual({ kind: "send" });
    expect(outcome([CHECKED], {}, SUPER)).toEqual({ kind: "send" });
    expect(outcome([CHECKED], { approve_block: null }, SUPER)).toEqual({ kind: "approve" });
  });

  it("переданный маркет: утверждающий утверждает, проверявший сам и остальные ждут", () => {
    const sent = { sent_to_approval_at: SENT, send_block: "already_sent" as const };
    expect(outcome([CHECKED], { ...sent, approve_block: null }, APPROVER).kind).toBe("approve");
    expect(outcome([CHECKED], { ...sent, approve_block: "four_eyes" }, SUPER).kind).toBe(
      "four_eyes",
    );
    expect(outcome([CHECKED], { ...sent, approve_block: "four_eyes" }).kind).toBe("sent");
  });

  it("причина сервера идёт с числом строк; закрытый сбор — отдельно", () => {
    const rows = [FLAGGED, CLEAN, UNMARKED, UNMARKED];
    const block = { send_block: "rows_not_marked" as const };
    expect(outcome(rows, block)).toEqual({ kind: "not_marked", count: 2, closed: false });
    expect(outcome(rows, block, MANAGER, true)).toEqual({
      kind: "not_marked",
      count: 2,
      closed: true,
    });
    expect(outcome([FLAGGED], { send_block: "rows_need_attention" })).toEqual({
      kind: "remarks",
      count: 1,
    });
  });

  it("маркет у оператора: исправляет возвращённое или ещё собирает", () => {
    const block = { send_block: "not_collected" as const };
    expect(outcome([RETURNED, CHECKED], { ...block, status: "rework" })).toEqual({
      kind: "rework",
      count: 1,
      closed: false,
    });
    expect(outcome([UNMARKED], { ...block, status: "in_progress" }).kind).toBe("collecting");
  });

  it("сервер уже разрешает, но свои строки не закончены — сначала они", () => {
    expect(outcome([FLAGGED, CLEAN], { approve_block: null }, SUPER)).toEqual({
      kind: "remarks",
      count: 1,
    });
    expect(outcome([CLEAN, CHECKED])).toEqual({ kind: "clean", count: 1 });
  });

  it("готовый, не собранный и ещё не переданный маркет — только факт", () => {
    expect(outcome([CHECKED], { status: "approved" }).kind).toBe("approved");
    expect(outcome([UNMARKED], { status: "not_collected" }).kind).toBe("not_collected");
    expect(outcome([CLEAN], {}, APPROVER).kind).toBe("view_only");
  });
});

describe("галочки и счётчики шагов", () => {
  const states = (rows: readonly Row[]) => stepStates(stepRows(rows), outcome(rows));

  it("счётчик — сколько строк ждут решения, галочка — когда ждать нечего", () => {
    expect(states([FLAGGED, CLEAN, CLEAN])).toMatchObject({
      remarks: { done: false, count: 1 },
      clean: { done: false, count: 2 },
    });
    expect(states([CHECKED])).toMatchObject({ remarks: { done: true }, clean: { done: true } });
    expect(states([RETURNED, CHECKED]).remarks).toEqual({ done: false, count: 0 });
  });

  it("оператор ничего не внёс — шаги пусты, а не готовы", () => {
    expect(states([UNMARKED])).toMatchObject({ remarks: { done: false }, clean: { done: false } });
  });
});

describe("цена исправлена офисом", () => {
  it("только если правка и последнее принятие — одно действие", () => {
    const accept = { action: "accept", row_version: 4 } as const;
    expect(wasCorrected([{ action: "edit", row_version: 4 }, accept])).toBe(true);
    expect(wasCorrected([accept, { action: "edit", row_version: 4 }])).toBe(true);
    expect(wasCorrected([{ action: "edit", row_version: 2 }, accept])).toBe(false);
    expect(wasCorrected([{ action: "edit", row_version: 4 }])).toBe(false);
  });
});
