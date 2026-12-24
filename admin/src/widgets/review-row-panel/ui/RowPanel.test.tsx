import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ReviewRow } from "@/shared/api";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { tr as t } from "@/test/translate";
import { RowPanel } from "./RowPanel";

/** Отмеченная строка с фото из первого маркета мока, где такая есть. */
async function markedRow(): Promise<ReviewRow> {
  const api = currentTestAdminApi();
  for (const wave of (await api.listWaves({ page: 1 })).items) {
    for (const store of await api.listReviewStores({ wave_id: wave.id })) {
      const rows = await api.listReviewRows(store.task_id, "all");
      const found = rows.find((row) => row.status !== "not_marked" && row.photos.length > 0);
      if (found) return found;
    }
  }
  throw new Error("в моке нет отмеченной строки с фото");
}

async function show(canThank: boolean) {
  await signIn("r.saidov");
  const row = await markedRow();
  const onPhotos = vi.fn();
  renderPage(
    <RowPanel
      row={row}
      editable={false}
      canThank={canThank}
      onReturn={vi.fn()}
      onPhotos={onPhotos}
    />,
    "/",
  );
  await screen.findByRole("heading", { name: row.sku.name });
  return { row, onPhotos };
}

describe("Подробности строки", () => {
  it("«Спасибо» видит только тот, кому сервер разрешит его отправить", async () => {
    const { onPhotos, row } = await show(true);
    expect(screen.getByRole("button", { name: t("review_screen.thanks") })).toBeInTheDocument();
    const [photo] = screen.getAllByRole("button", {
      name: t("review_screen.photo_of", { name: row.sku.name }),
    });
    if (photo) await userEvent.setup().click(photo);
    expect(onPhotos).toHaveBeenCalledWith(row, 0);
  });

  it("без права `review.edit` кнопки нет", async () => {
    await show(false);
    expect(screen.queryByRole("button", { name: t("review_screen.thanks") })).toBeNull();
  });
});
