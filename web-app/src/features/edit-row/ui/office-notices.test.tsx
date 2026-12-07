import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import type { AppRow } from "@/shared/api/contracts/collection";
import { initI18n } from "@/shared/i18n";
import { OfficeNotices } from "./office-notices";

const REVIEWER = "Малика Турсунова";
const OPTIONS = { collected: 0, rework: 0, withOfficeChecked: false };

function baseRow(): AppRow {
  const [row] = buildRows("t1", 1, OPTIONS);
  if (!row) throw new Error("нет строки фикстуры");
  return row;
}

const rework: AppRow = {
  ...baseRow(),
  status: "rework",
  office_comment: "Цена на фото 12 900, в строке 129 000.",
  office_return_reason: "price",
  office_comment_author: REVIEWER,
  office_comment_at: "2026-12-14T09:20:00.000Z",
};

const checked: AppRow = {
  ...baseRow(),
  status: "office_checked",
  editable: false,
  office_edited: true,
  office_thanks: { author: REVIEWER, at: "2026-12-14T09:21:00.000Z", comment: null },
};

async function renderNotices(row: AppRow, locale: "ru" | "uz" | "en" = "ru") {
  const i18n = await initI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <OfficeNotices row={row} />
    </I18nextProvider>,
  );
}

describe("OfficeNotices", () => {
  it("shows the office comment, the localized reason and who wrote it in rework", async () => {
    await renderNotices(rework);
    expect(screen.getByText("Комментарий отдела мониторинга")).toBeTruthy();
    expect(screen.getByText(REVIEWER)).toBeTruthy();
    expect(screen.getByText(rework.office_comment ?? "")).toBeTruthy();
    expect(screen.getByText(/Уточнить цену/)).toBeTruthy();
    expect(screen.getByText(/она снова уйдёт на проверку/)).toBeTruthy();
  });

  it.each([
    ["uz", /Narxni aniqlashtiring/],
    ["en", /Clarify the price/],
  ] as const)("localizes the return reason in %s", async (locale, text) => {
    await renderNotices(rework, locale);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("shows the read-only banner and the thanks message for a checked row", async () => {
    await renderNotices(checked);
    expect(screen.getByText("Офис принял строку")).toBeTruthy();
    expect(screen.getByText("Спасибо!")).toBeTruthy();
    expect(screen.getByText(/изменить её нельзя/)).toBeTruthy();
  });

  it("shows the office text of the thanks when there is one", async () => {
    await renderNotices({
      ...checked,
      office_thanks: { author: null, at: "2026-12-14T09:21:00.000Z", comment: "Отличная работа" },
    });
    expect(screen.getByText("Отличная работа")).toBeTruthy();
    expect(screen.queryByText("Спасибо!")).toBeNull();
  });

  it("shows nothing for a row the office has not touched", async () => {
    await renderNotices(baseRow());
    expect(screen.queryByText("Комментарий отдела мониторинга")).toBeNull();
    expect(screen.queryByText("Офис принял строку")).toBeNull();
  });
});
