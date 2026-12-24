import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useIndexLabels } from "@/entities/price-index";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { renderSettingsScreen } from "@/test/settings";
import { useIndexPage } from "../model/use-index-page";
import { IndexesToolbar } from "./IndexesToolbar";

function Toolbar() {
  const page = useIndexPage();
  const labels = useIndexLabels([]);
  return (
    <>
      <IndexesToolbar page={page} labels={labels} />
      <output>{page.wave?.id}</output>
    </>
  );
}

const SHOWN = /несколько сборов. Показан: KVI · /;

/** Ответ мока, где у KVI на неделе появился второй, более ранний в списке сбор. */
function withEarlierCollection() {
  const api = currentTestAdminApi();
  const original = api.getBasketIndexes.bind(api);
  vi.spyOn(api, "getBasketIndexes").mockImplementation(async (query) => {
    const data = await original(query);
    const shown = data.waves.find(
      (wave) => wave.basket_id === KVI_ID && wave.source === "collected",
    );
    if (!shown) throw new Error("В моке нет собранной волны KVI");
    return { ...data, waves: [{ ...shown, id: "earlier" }, ...data.waves] };
  });
}

describe("панель «Индексов»: несколько сборов корзины за неделю", () => {
  it("один сбор — без пояснения", async () => {
    await renderSettingsScreen(<Toolbar />);
    await waitFor(() => expect(screen.getByRole("status")).not.toBeEmptyDOMElement());
    expect(screen.queryByText(SHOWN)).not.toBeInTheDocument();
  });

  it("несколько — подписан показанный сбор, и вкладки берут его, а не первый в списке", async () => {
    withEarlierCollection();
    await renderSettingsScreen(<Toolbar />);
    expect(await screen.findByText(SHOWN)).toBeInTheDocument();
    expect(screen.getByRole("status")).not.toHaveTextContent("earlier");
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  });
});
