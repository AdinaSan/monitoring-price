import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { renderPage } from "@/test/monitoring";
import { signIn } from "@/test/sign-in";
import { InfluenceHint } from "./InfluenceHint";

const title = () => i18n.t("hints.influence_title");
const button = () => screen.getByRole("button", { name: title() });

async function open() {
  await signIn("r.saidov");
  renderPage(<InfluenceHint />, "/");
  await screen.findByRole("button", { name: title() });
}

describe("подсказка «Как считается вклад в PI»", () => {
  it("открывается наведением и закрывается, когда курсор ушёл", async () => {
    await open();
    fireEvent.pointerEnter(button(), { pointerType: "mouse" });
    expect(await screen.findByRole("dialog", { name: title() })).toHaveTextContent(
      i18n.t("hints.influence_formula"),
    );
    fireEvent.pointerLeave(button(), { pointerType: "mouse" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("нажатие закрепляет окошко, Escape закрывает, фокус остаётся на кнопке", async () => {
    const user = userEvent.setup();
    await open();
    await user.click(button());
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(button()).toHaveFocus();
  });

  it("с клавиатуры: Enter переводит фокус в окошко к ссылкам, Escape возвращает на кнопку", async () => {
    const user = userEvent.setup();
    await open();
    button().focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(dialog).toHaveFocus());
    expect(screen.getByRole("link", { name: i18n.t("hints.influence_help_link") })).toHaveAttribute(
      "href",
      "/help/indexes",
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(button()).toHaveFocus();
  });
});
