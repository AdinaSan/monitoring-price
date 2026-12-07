import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import type { AppRow } from "@/shared/api/contracts/collection";
import { initI18n } from "@/shared/i18n";
import { RowNotices } from "./row-notices";

const NO_COLLECTED = { collected: 0, rework: 0, withOfficeChecked: false };

async function renderNotices(row: AppRow) {
  const i18n = await initI18n("ru");
  render(
    <I18nextProvider i18n={i18n}>
      <RowNotices row={row} status="idle" onDismissConflict={() => undefined} />
    </I18nextProvider>,
  );
}

describe("RowNotices", () => {
  it("explains a price far from Korzinka without showing our price", async () => {
    const [base] = buildRows("t1", 1, NO_COLLECTED);
    if (!base) throw new Error("нет строки фикстуры");
    await renderNotices({
      ...base,
      status: "attention",
      shelf_price: 130_000,
      warnings: ["our_price_gap"],
      photo_requested: true,
    });
    expect(screen.getByText(/сильно отличается от цены Korzinka/).textContent).toContain(
      "Korzinka",
    );
  });
});
