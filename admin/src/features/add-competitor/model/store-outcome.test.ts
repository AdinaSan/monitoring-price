import { describe, expect, it } from "vitest";
import { NONE } from "@/entities/location";
import { storeOutcomes } from "./store-outcome";

describe("Чем станет добавляемый маркет", () => {
  it("первый в регионе — основной, следующий — запасной; без региона подсказки нет", () => {
    expect(storeOutcomes(["tk", "tk", NONE, "sa"], [], false)).toEqual([
      "primary",
      "reserve",
      null,
      "primary",
    ]);
  });
  it("основной в регионе уже есть — новый маркет запасной", () => {
    expect(storeOutcomes(["tk", "sa"], ["tk"], false)).toEqual(["reserve", "primary"]);
  });
  it("цены в филиалах разные — каждый проверяется отдельно", () => {
    expect(storeOutcomes(["tk", "tk"], ["tk"], true)).toEqual(["separate", "separate"]);
  });
});
