import { describe, expect, it } from "vitest";
import { firstMarketToWork, marketGroup, marketGroups, marketNote } from "./market-groups";

type Status = Parameters<typeof marketNote>[0]["status"];

const SENT = "2026-12-24T10:00:00Z";
const ROWS = {
  total: 10,
  not_marked: 0,
  actual: 0,
  entered: 0,
  attention: 0,
  rework: 0,
  office_checked: 0,
};
const store = (status: Status, sent: string | null = null, rows: Partial<typeof ROWS> = {}) => ({
  status,
  sent_to_approval_at: sent,
  rows: { ...ROWS, ...rows },
});

describe("группы маркетов", () => {
  const all = { approve: true };

  it("показывает, чей сейчас ход", () => {
    expect(marketGroup(store("collected"), all)).toBe("to_review");
    expect(marketGroup(store("collected", SENT), all)).toBe("to_approve");
    expect(marketGroup(store("in_progress"), all)).toBe("at_operator");
    expect(marketGroup(store("rework"), all)).toBe("at_operator");
    expect(marketGroup(store("not_started"), all)).toBe("at_operator");
    expect(marketGroup(store("approved", SENT), all)).toBe("done");
    expect(marketGroup(store("not_collected"), all)).toBe("done");
  });

  it("кто не утверждает, группы «Ждут утверждения» не видит: переданный маркет — в «Готово»", () => {
    expect(marketGroup(store("collected", SENT), { approve: false })).toBe("done");
    expect(marketGroups({ edit: true, approve: false })).not.toContain("to_approve");
    expect(marketGroups({ edit: false, approve: true })[0]).toBe("to_approve");
  });

  it("первый маркет для работы зависит от прав", () => {
    const stores = [store("in_progress"), store("collected", SENT), store("collected")];
    expect(firstMarketToWork(stores, { edit: true, approve: true })).toBe(stores[2]);
    expect(firstMarketToWork(stores, { edit: false, approve: true })).toBe(stores[1]);
    expect(firstMarketToWork(stores, { edit: false, approve: false })).toBeNull();
  });
});

describe("строка о маркете в списке", () => {
  it("на проверке — сколько замечаний и строк без них, затем неотмеченные или «всё проверено»", () => {
    const open = store("collected", null, { attention: 1, entered: 20, actual: 2, not_marked: 78 });
    expect(marketNote(open)).toEqual({ kind: "rows", remarks: 1, clean: 22 });
    // Отмечена часть товаров и всё отмеченное принято — маркет можно передать без остальных (Q-68).
    expect(marketNote(store("collected", null, { not_marked: 3 }))).toEqual({ kind: "checked" });
    // Не отмечено ничего — ждём оператора.
    expect(marketNote(store("collected", null, { not_marked: 10 }))).toEqual({
      kind: "not_marked",
      count: 10,
    });
    expect(marketNote(store("collected", null, { office_checked: 10 }))).toEqual({
      kind: "checked",
    });
  });

  it("в остальных состояниях — кого ждём", () => {
    expect(marketNote(store("in_progress", null, { not_marked: 4 }))).toEqual({
      kind: "collecting",
      done: 6,
      total: 10,
    });
    expect(marketNote(store("rework"))).toEqual({ kind: "rework" });
    expect(marketNote(store("collected", SENT))).toEqual({ kind: "sent" });
    expect(marketNote(store("approved", SENT))).toEqual({ kind: "approved" });
  });
});
