import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { XlsxImportFlow } from "./XlsxImportFlow";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const file = (name: string) => new File(["data"], name, { type: XLSX });
const flow = <XlsxImportFlow kind={{ type: "competitor" }} />;

async function upload(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.upload(await screen.findByTestId("xlsx-input"), file(name));
}

describe("Загрузка конкурентов из Excel", () => {
  it("показывает, что добавится, и применяет; повторная загрузка ничего нового не даёт", async () => {
    await renderSettingsScreen(flow);
    const user = userEvent.setup();
    await upload(user, "konkurenty.xlsx");
    expect(
      await screen.findByText(t("competitors.import_new_competitors", { names: "Makro" })),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        t("competitors.import_new_stores", { count: 3, cities: "Ташкент — 2, Фергана — 1" }),
      ),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: t("competitors.import_apply", { count: 3 }) }),
    );
    expect(
      await screen.findByText(
        t("competitors.import_applied", { competitors: 1, stores: 3, unchanged: 2 }),
      ),
    ).toBeInTheDocument();
    const [created] = (await currentTestAdminApi().listCompetitors({ q: "Makro" })).items;
    expect(created?.stores.map((store) => [store.name, store.role])).toEqual([
      ["Makro Чиланзар", "primary"],
      ["Makro Юнусабад", "reserve"],
      ["Makro Фергана", "primary"],
    ]);

    await user.click(screen.getByRole("button", { name: t("xlsx_import.upload_next") }));
    await upload(user, "konkurenty.xlsx");
    expect(await screen.findByText(t("competitors.import_nothing_new"))).toBeInTheDocument();
  });

  it("файл с ошибками: строка, ячейка и причина; добавить нельзя, ничего не записано", async () => {
    await renderSettingsScreen(flow);
    const user = userEvent.setup();
    await upload(user, "konkurenty_error.xlsx");
    expect(
      await screen.findByText(/Строка 7, ячейка C7: Города «Атлантида» нет в справочнике/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: t("competitors.import_apply", { count: 3 }) }),
    ).toBeDisabled();
    await waitFor(async () =>
      expect((await currentTestAdminApi().listChains({ q: "Makro" })).items).toHaveLength(0),
    );
  });
});
