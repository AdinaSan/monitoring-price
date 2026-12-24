import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  basketPath,
  competitorPath,
  operatorPath,
  reviewPath,
  skuPath,
} from "@/shared/config/routes";
import { renderPage } from "@/test/monitoring";
import { renderWithProviders } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { BasketLink, CompetitorLink, MarketReviewLink, OperatorLink, SkuLink } from "../index";

const OPERATOR = { id: "operator-1", full_name: "Азиз Каримов" };
const LINKS = {
  [OPERATOR.full_name]: operatorPath(OPERATOR.id),
  KVI: basketPath("basket-1"),
  "Makro · Чиланзар": reviewPath("wave-1", "task-1"),
  "Сахар-песок 1 кг": skuPath("sku-1"),
  "Сеть А & Ко": competitorPath("Сеть А & Ко"),
};

const all = (
  <>
    <OperatorLink operator={OPERATOR} />
    <BasketLink basketId="basket-1">KVI</BasketLink>
    <MarketReviewLink waveId="wave-1" taskId="task-1">
      Makro · Чиланзар
    </MarketReviewLink>
    <SkuLink skuId="sku-1">Сахар-песок 1 кг</SkuLink>
    <CompetitorLink name="Сеть А & Ко" />
  </>
);

/** Что из имён стало ссылкой у этой роли. */
async function linkedNames(login: string): Promise<(string | null)[]> {
  await signIn(login);
  renderPage(all, "/");
  await screen.findByText(OPERATOR.full_name);
  return screen.queryAllByRole("link").map((link) => link.textContent);
}

describe("Ссылки на объекты: только туда, куда сотрудника пустят", () => {
  it("суперадмин: каждое имя ведёт на свой экран", async () => {
    expect(await linkedNames("r.saidov")).toEqual(Object.keys(LINKS));
    for (const [name, href] of Object.entries(LINKS)) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });

  it("менеджер: оператор и маркет — ссылки, настройки — текст", async () => {
    expect(await linkedNames("m.tursunova")).toEqual([OPERATOR.full_name, "Makro · Чиланзар"]);
    expect(screen.getByText("KVI")).toBeInTheDocument();
  });

  it("утверждающий: только маркет", async () => {
    expect(await linkedNames("l.nuriddinova")).toEqual(["Makro · Чиланзар"]);
  });

  it("без входа и без роутера — обычный текст", () => {
    renderWithProviders(all);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Сеть А & Ко")).toBeInTheDocument();
  });
});
