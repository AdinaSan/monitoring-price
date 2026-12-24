import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { KVI_ID } from "@/test/basket-ids";
import { WithBasket } from "@/test/baskets";
import { renderSettingsScreen } from "@/test/settings";
import { tr as t } from "@/test/translate";
import { UncollectedChains } from "./UncollectedChains";

const screenOf = (
  <WithBasket id={KVI_ID}>
    {(basket) => (
      <>
        <h1>{basket.name}</h1>
        <UncollectedChains basket={basket} />
      </>
    )}
  </WithBasket>
);

describe("Маркеты сети, которой нет в конкурентах корзины", () => {
  it("называет сеть и добавляет её одной кнопкой; после этого подсказка исчезает", async () => {
    await renderSettingsScreen(screenOf);
    const add = await screen.findByRole("button", { name: t("baskets.uncollected_add") });
    const api = currentTestAdminApi();
    const before = await api.getBasket(KVI_ID);
    const [chain] = before.uncollected_chains;
    if (!chain) throw new Error("В сиде KVI нет сети вне конкурентов");
    expect(
      screen.getByText(t("baskets.uncollected_text", { names: chain.name })),
    ).toBeInTheDocument();

    await userEvent.setup().click(add);
    await waitFor(() => expect(add).not.toBeInTheDocument());
    const after = await api.getBasket(KVI_ID);
    expect(after.uncollected_chains).toEqual([]);
    expect(after.collectable_stores_count).toBe(before.collectable_stores_count + 1);
  });
});
