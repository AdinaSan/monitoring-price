import { describe, expect, it } from "vitest";
import { COMPETITORS, DIRECTORY, SAMARKAND, TASHKENT } from "@/test/basket-wizard";
import { competitorsWithoutStores, placeGroups } from "./places";
import { planOf } from "./plan";
import { EMPTY_WIZARD, toggleOperator, togglePlaces } from "./wizard-state";

const linesOf = (name: string) =>
  DIRECTORY.groups.find((group) => group.competitor.name === name)?.lines ?? [];

describe("Строки шага «Где»", () => {
  it("обычная сеть — строка на регион: основной маркет, без основного — первый", () => {
    expect(
      linesOf("makro").map((line) => [
        line.key,
        line.store?.name,
        line.type === "region" && line.hasPrimary,
      ]),
    ).toEqual([
      ["makro:r-tk", "makro-main", true],
      ["makro:r-sa", "makro-sam", false],
    ]);
  });

  it("сеть с разными ценами и базар — строка на маркет; конкурент без маркетов не показан", () => {
    expect(linesOf("havas").map((line) => [line.type, line.key])).toEqual([
      ["store", "havas-1"],
      ["store", "havas-2"],
    ]);
    expect(linesOf("chorsu").map((line) => line.key)).toEqual(["chorsu-1"]);
    expect(DIRECTORY.groups.map((group) => group.competitor.name)).not.toContain("empty");
  });

  it("конкуренты без действующих маркетов собираются отдельным списком — показать причину", () => {
    const empty = competitorsWithoutStores(COMPETITORS);
    const shown = new Set(placeGroups(COMPETITORS).map((group) => group.competitor.id));
    expect(empty.length).toBeGreaterThan(0);
    expect(empty.every((competitor) => !shown.has(competitor.id))).toBe(true);
    expect(empty.length + shown.size).toBe(COMPETITORS.length);
  });

  it("регион, маркеты которого не вошли в ответ, берётся из списка основных", () => {
    const [makro] = COMPETITORS;
    if (!makro) throw new Error("нет сети в наборе");
    const [group] = placeGroups([
      {
        ...makro,
        stores: [],
        primary_regions: [
          {
            region_id: SAMARKAND.id,
            region_name_ru: "Самарканд",
            region_name_uz: "Samarqand",
            region_name_en: "Samarkand",
            stores_count: 1,
          },
        ],
      },
    ]);
    expect(group?.lines).toMatchObject([
      { type: "region", key: "makro:r-sa", store: null, hasPrimary: true },
    ]);
  });
});

describe("План мастера", () => {
  const picked = togglePlaces(EMPTY_WIZARD, ["makro:r-tk", "chorsu-1", "удалённый"], true);

  it("опорный магазин нужен только регионам сетей, у базара он свой", () => {
    const plan = planOf(picked, DIRECTORY);
    expect(plan.regions.map((region) => region.id)).toEqual(["r-tk", "r-fa"]);
    expect(plan.anchors.map(({ region, stores }) => [region.id, stores.length])).toEqual([
      [TASHKENT.id, 1],
    ]);
  });

  it("операторы — только выбранных регионов, с числом маркетов; регионы без оператора видны", () => {
    const plan = planOf(toggleOperator(picked, "op-Азиз", true), DIRECTORY);
    expect(plan.operators.map(({ operator, places }) => [operator.full_name, places])).toEqual([
      ["Азиз", 1],
      ["Рано", 2],
    ]);
    expect(plan.hiddenOperators).toBe(2);
    expect(plan.regionsWithoutOperator.map((region) => region.id)).toEqual(["r-fa"]);
  });

  it("снятый регион убирает и выбранного в нём оператора", () => {
    const state = togglePlaces(toggleOperator(picked, "op-Азиз", true), ["makro:r-tk"], false);
    expect(planOf(state, DIRECTORY).chosenOperators).toEqual([]);
  });
});
