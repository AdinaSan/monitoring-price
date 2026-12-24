import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildCatalog } from "@/shared/api/mock/widgets-catalog";
import { renderWithProviders } from "@/test/render";
import { CatalogCard } from "./CatalogCard";

const item = buildCatalog().items.find((entry) => entry.type === "sku_price_history");

describe("карточка каталога виджетов", () => {
  it("говорит, для чего виджет, что в нём можно выбрать, и даёт пример", () => {
    if (!item) throw new Error("no item");
    renderWithProviders(
      <CatalogCard item={item} selected={false} onDashboard={false} onSelect={vi.fn()} />,
    );
    const card = screen.getByRole("button");
    expect(card).toHaveTextContent(
      "Для чего: Показывает, как менялась цена одного товара в разных сетях",
    );
    expect(card).toHaveTextContent(
      "Можно выбрать: товар — обязательно, регион, корзина, сеть, период",
    );
    expect(card).toHaveTextContent("Пример: Молоко 1 л за последние 12 недель в Ташкенте");
  });
});
