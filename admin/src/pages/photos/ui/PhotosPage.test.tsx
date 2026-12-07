import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { PhotosPage } from "./PhotosPage";

/** Карточки фото — кнопки с превью внутри. */
async function photoCards() {
  await screen.findByText(/Найдено/);
  return screen.getAllByRole("button").filter((button) => button.querySelector("img"));
}

describe("Фото (AD-5.07)", () => {
  it("лента: счётчик, карточки и просмотр со стрелками клавиатуры", async () => {
    await signIn("r.saidov");
    renderPage(<PhotosPage />, "/photos");
    const user = userEvent.setup();
    const cards = await photoCards();
    expect(cards.length).toBeGreaterThan(5);
    expect(screen.getByText(/Найдено/)).toBeInTheDocument();

    await user.click(cards[0] ?? document.body);
    const viewer = await screen.findByRole("dialog", {
      name: i18n.t("photos_screen.viewer_title"),
    });
    expect(within(viewer).getByText(/ 1 из /)).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(await within(viewer).findByText(/ 2 из /)).toBeInTheDocument();
    await user.click(
      within(viewer).getByRole("button", { name: i18n.t("photos_screen.viewer_prev") }),
    );
    expect(await within(viewer).findByText(/ 1 из /)).toBeInTheDocument();
  });

  it("страница ленты уходит в запрос и меняется постраничным выводом", async () => {
    await signIn("r.saidov");
    const list = vi.spyOn(currentTestAdminApi(), "listPhotos");
    renderPage(<PhotosPage />, "/photos");
    const user = userEvent.setup();
    await photoCards();
    await user.click(screen.getByRole("button", { name: i18n.t("list.next") }));
    await waitFor(() => expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
  });

  it("«По SKU»: без SKU — подсказка, с SKU в адресе — коллаж с медианой", async () => {
    await signIn("r.saidov");
    const feed = await currentTestAdminApi().listPhotos({ page_size: 1 });
    const sku = feed.items[0]?.rows[0]?.sku;
    renderPage(<PhotosPage />, `/photos?view=sku&sku=${sku?.id ?? ""}`);
    expect(await screen.findByRole("heading", { name: sku?.name ?? "" })).toBeInTheDocument();
    expect(screen.getByText(i18n.t("photos_screen.price_median"))).toBeInTheDocument();
  });

  it("«По SKU» без выбранного SKU просит выбрать его", async () => {
    await signIn("r.saidov");
    renderPage(<PhotosPage />, "/photos?view=sku");
    expect(await screen.findByText(i18n.t("photos_screen.sku_pick_text"))).toBeInTheDocument();
  });

  it("менеджер Ферганы: фото нет — пустое состояние", async () => {
    await signIn("b.nazarov");
    renderPage(<PhotosPage />, "/photos");
    expect(
      await screen.findByText(i18n.t("photos_screen.empty_filtered_title")),
    ).toBeInTheDocument();
  });
});
