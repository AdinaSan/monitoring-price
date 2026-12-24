import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { IndexLabels } from "@/entities/price-index";
import type { BasketIndexItem } from "@/shared/api";
import { renderWithProviders } from "@/test/render";
import { tr as t } from "@/test/translate";
import { indexMatrix } from "../model/index-matrix";
import { BasketIndexesTable } from "./BasketIndexesTable";

const ITEM: BasketIndexItem = {
  chain_id: "Сеть А",
  basket_id: "KVI",
  wave_id: null,
  starts_at: null,
  ends_at: null,
  pi: 0.95,
  found: 8,
  total: 10,
  analog: 0,
  analog_share: 0,
};
const labels: IndexLabels = {
  chain: (id) => id ?? "",
  hasChain: () => true,
  basket: (id) => id,
  basketCode: (id) => id,
  category: () => "",
  region: () => "",
  km: () => "",
};
const wave = (basket_id: string) => ({ basket_id, source: "collected" }) as const;

describe("Индексы: разные отметки у пустых ячеек", () => {
  it("нет в корзине — «—», маркеты не утверждены — «не утверждено», даже если PI сети нет нигде", () => {
    const { columns, rows } = indexMatrix(
      {
        waves: [wave("KVI"), wave("SKVI")],
        items: [ITEM],
        awaiting_approval: [{ basket_id: "SKVI", chain_id: "Сеть Б", markets: 2 }],
      },
      labels.chain,
    );
    expect(rows.map((row) => [row.chainId, ...row.cells.map((cell) => cell.kind)])).toEqual([
      ["Сеть А", "value", "absent"],
      ["Сеть Б", "absent", "awaiting"],
    ]);

    renderWithProviders(<BasketIndexesTable columns={columns} rows={rows} labels={labels} />);
    const waiting = screen.getByRole("row", { name: /Сеть Б/ });
    expect(within(waiting).getByText(t("indexes.awaiting_aria"))).toBeInTheDocument();
    expect(within(waiting).getByText(t("indexes.not_in_basket"))).toBeInTheDocument();
  });
});
