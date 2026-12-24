import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RequireAuth } from "@/app/router/guards";
import type { ExportStatus } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderRoutes } from "@/test/render";
import { signIn } from "@/test/sign-in";
import { saveBlob } from "@/shared/lib/download";
import { ExportPage } from "./ExportPage";

vi.mock("@/shared/lib/download", () => ({ saveBlob: vi.fn() }));

function renderExport() {
  return renderRoutes(
    [
      { path: "/login", element: <p>login-page</p> },
      { element: <RequireAuth />, children: [{ path: "/export", element: <ExportPage /> }] },
    ],
    "/export",
  );
}

/** Строка истории со статусом из словаря. */
async function rowWithStatus(status: ExportStatus) {
  const tag = await screen.findByText(i18n.t(`export_screen.status_${status}`));
  const row = tag.closest("tr");
  if (!row) throw new Error("нет строки истории");
  return row;
}

/** Раскрывает вопрос выгрузки: виден всегда один. */
async function openStep(user: UserEvent, step: "wave" | "prices" | "file") {
  await user.click(
    screen.getByRole("button", { name: new RegExp(i18n.t(`export_screen.step_${step}`)) }),
  );
}

describe("ExportPage: выгрузка xlsx (AD-5.08)", () => {
  it("«Сформировать файл» ставит выгрузку в очередь с параметрами формы; она появляется в истории", async () => {
    await signIn("r.saidov");
    const create = vi.spyOn(currentTestAdminApi(), "createExport");
    renderExport();
    const user = userEvent.setup();
    await rowWithStatus("completed");

    await openStep(user, "prices");
    await user.click(screen.getByRole("radio", { name: i18n.t("export_screen.scope_draft") }));
    await openStep(user, "file");
    await user.click(screen.getByRole("checkbox", { name: /Сводка/ }));
    await user.click(screen.getByRole("radio", { name: /Временные ссылки/ }));
    await user.click(screen.getByRole("button", { name: i18n.t("export_screen.generate") }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      draft: true,
      include_details: true,
      include_summary: false,
      photo_link_mode: "temporary",
    });
    const queued = await rowWithStatus("queued");
    expect(queued).toHaveTextContent(i18n.t("export_screen.scope_draft"));
    expect(queued).not.toHaveTextContent(i18n.t("export_screen.sheet_summary"));
  });

  it("раскрыт один вопрос; ответы видны и в свёрнутых строках", async () => {
    await signIn("r.saidov");
    renderExport();
    const user = userEvent.setup();
    await rowWithStatus("completed");
    const step = (id: "wave" | "prices" | "file") =>
      screen.getByRole("button", { name: new RegExp(i18n.t(`export_screen.step_${id}`)) });
    expect(step("wave")).toHaveAttribute("aria-expanded", "true");
    expect(step("prices")).toHaveTextContent(i18n.t("export_screen.all_regions"));
    await openStep(user, "file");
    expect(step("wave")).toHaveAttribute("aria-expanded", "false");
    expect(step("file")).toHaveAttribute("aria-expanded", "true");
  });

  it("сборов ещё не было: кнопка недоступна и сказано почему", async () => {
    await signIn("r.saidov");
    vi.spyOn(currentTestAdminApi(), "listWaves").mockResolvedValue({
      items: [],
      meta: { page: 1, page_size: 100, total: 0, total_pages: 0 },
    });
    renderExport();
    expect(await screen.findByText(i18n.t("export_screen.empty_waves"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: i18n.t("export_screen.generate") })).toBeDisabled();
  });

  it("упавшую выгрузку можно повторить", async () => {
    await signIn("r.saidov");
    const retry = vi.spyOn(currentTestAdminApi(), "retryExport");
    renderExport();
    const user = userEvent.setup();
    const failed = await rowWithStatus("failed");
    await user.click(within(failed).getByRole("button", { name: i18n.t("export_screen.retry") }));
    await waitFor(() => expect(retry).toHaveBeenCalledTimes(1));
    expect(await rowWithStatus("queued")).toBeInTheDocument();
  });

  it("временные ссылки отзываются после подтверждения; кнопка «Отозвать» пропадает", async () => {
    await signIn("r.saidov");
    const revoke = vi.spyOn(currentTestAdminApi(), "revokeExportLinks");
    renderExport();
    const user = userEvent.setup();
    const ready = await rowWithStatus("completed");
    await user.click(
      within(ready).getByRole("button", { name: i18n.t("export_screen.revoke_links") }),
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: i18n.t("export_screen.revoke_confirm") }),
    );

    await waitFor(() => expect(revoke).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: i18n.t("export_screen.revoke_links") }),
      ).not.toBeInTheDocument(),
    );
  });

  it("«Скачать» сохраняет файл под именем с сервера", async () => {
    await signIn("r.saidov");
    const download = vi.spyOn(currentTestAdminApi(), "downloadExport");
    renderExport();
    const user = userEvent.setup();
    const ready = await rowWithStatus("completed");
    await user.click(within(ready).getByRole("button", { name: i18n.t("export_screen.download") }));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const [blob, fileName] = vi.mocked(saveBlob).mock.calls[0] ?? [];
    expect(blob).toBeInstanceOf(Blob);
    expect(fileName).toMatch(/\.xlsx$/);
  });

  it("говорит, сколько маркетов утверждено; пустую выгрузку не даёт начать и объясняет почему", async () => {
    await signIn("r.saidov");
    const preview = vi.spyOn(currentTestAdminApi(), "previewExport").mockResolvedValue({
      markets_total: 6,
      markets_approved: 0,
      markets_with_prices: 4,
      temporary_link_ttl_days: 30,
    });
    renderExport();
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: i18n.t("export_screen.generate") });
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveAccessibleDescription(i18n.t("export_screen.empty_approved"));
    expect(screen.getByRole("link", { name: i18n.t("export_screen.open_review") })).toHaveAttribute(
      "href",
      reviewPath(preview.mock.calls.at(-1)?.[0].wave_id ?? ""),
    );

    await user.click(screen.getByRole("button", { name: i18n.t("export_screen.take_draft") }));
    expect(button).toBeEnabled();
    expect(button).toHaveAccessibleDescription(i18n.t("export_screen.ready_draft"));
    expect(screen.getByText("4 из 6 маркетов")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: new RegExp(i18n.t("export_screen.step_prices")) }),
    ).toHaveTextContent(i18n.t("export_screen.scope_draft"));
    await openStep(user, "file");
    expect(
      screen.getByText(i18n.t("export_screen.photo_temporary_ttl", { count: 30 })),
    ).toBeInTheDocument();
  });

  it("причина ошибки написана в строке, а не в подсказке при наведении", async () => {
    await signIn("r.saidov");
    renderExport();
    const failed = await rowWithStatus("failed");
    expect(within(failed).getByText(/^Причина: Выгружать нечего/)).toBeVisible();
  });
});
