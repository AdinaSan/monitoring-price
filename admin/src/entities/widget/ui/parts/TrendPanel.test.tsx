import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { TrendPanel } from "./TrendPanel";

const trend = (values: readonly (number | null)[][]) => (
  <TrendPanel
    labels={["Н51", "Н52"]}
    series={values.map((items, index) => ({
      key: String(index),
      name: `Корзина ${String(index)}`,
      link: `Корзина ${String(index)}`,
      values: items,
    }))}
    ariaLabel="Стоимость"
    axisLabel="Стоимость, сум"
  />
);

describe("ряд цен виджета", () => {
  it("один сбор: крупные суммы и пояснение вместо графика", () => {
    render(
      trend([
        [null, 97_359],
        [null, 21_490],
      ]),
    );
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText(/97\s359/)).toBeInTheDocument();
    expect(screen.getByText(i18n.t("charts.single_point"))).toBeInTheDocument();
  });

  it("очень разные суммы: у каждой корзины свой график", () => {
    render(
      trend([
        [97_000, 97_359],
        [21_000, 21_490],
      ]),
    );
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByText(i18n.t("widgets.view.own_scale"))).toBeInTheDocument();
  });
});
