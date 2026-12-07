import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { ReviewRowsEmpty } from "./ReviewRowsEmpty";

describe("ReviewRowsEmpty (AD-5.10, макет States)", () => {
  it("«Предупреждений нет»: подсказка про утверждение и «Показать все строки»", async () => {
    const showAll = vi.fn();
    renderWithProviders(<ReviewRowsEmpty filter="warnings" canSend onShowAll={showAll} />);
    expect(screen.getByText(i18n.t("review_screen.empty_warnings_title"))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("review_screen.empty_can_send"))).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: i18n.t("review_screen.show_all_rows") }),
    );
    expect(showAll).toHaveBeenCalledTimes(1);
  });

  it("без права передать — без подсказки; для «Все» — без кнопки", () => {
    renderWithProviders(<ReviewRowsEmpty filter="all" canSend={false} onShowAll={vi.fn()} />);
    expect(screen.getByText(i18n.t("review_screen.empty_all_title"))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t("review_screen.empty_can_send"))).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
