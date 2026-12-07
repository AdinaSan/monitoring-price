import { describe, expect, it } from "vitest";
import { buildRoleRequest, displacedPrimary, isRoleChanged } from "./store-role";

const ACTIVE = null;
const primary = {
  id: "a",
  name: "Сеть А · Самарканд",
  role: "primary",
  archived_at: ACTIVE,
} as const;
const reserve = {
  id: "b",
  name: "Сеть А · Каттакурган",
  role: "reserve",
  archived_at: ACTIVE,
} as const;

describe("buildRoleRequest", () => {
  it("у резервного передаёт режим, у основного — нет", () => {
    expect(buildRoleRequest("reserve", "full")).toEqual({ role: "reserve", reserve_mode: "full" });
    expect(buildRoleRequest("primary", "full")).toEqual({ role: "primary" });
  });
});

describe("isRoleChanged", () => {
  it("смена роли и смена режима резервного — изменение; тот же выбор — нет", () => {
    expect(isRoleChanged({ role: "primary", reserve_mode: null }, "primary", "full")).toBe(false);
    expect(isRoleChanged({ role: "primary", reserve_mode: null }, "reserve", "missing_only")).toBe(
      true,
    );
    expect(isRoleChanged({ role: "reserve", reserve_mode: "full" }, "reserve", "full")).toBe(false);
    expect(
      isRoleChanged({ role: "reserve", reserve_mode: "full" }, "reserve", "missing_only"),
    ).toBe(true);
  });
});

describe("displacedPrimary", () => {
  it("новый основной вытесняет прежнего основного той же сети и региона", () => {
    expect(displacedPrimary([primary, reserve], reserve, "primary")).toEqual(primary);
  });

  it("не вытесняет, если маркет и так основной или становится резервным", () => {
    expect(displacedPrimary([primary, reserve], primary, "primary")).toBeNull();
    expect(displacedPrimary([primary, reserve], primary, "reserve")).toBeNull();
  });

  it("архивный основной и отсутствие основного не считаются", () => {
    expect(
      displacedPrimary(
        [{ ...primary, archived_at: "2026-12-01T00:00:00Z" }, reserve],
        reserve,
        "primary",
      ),
    ).toBeNull();
    expect(displacedPrimary([reserve], reserve, "primary")).toBeNull();
  });
});
