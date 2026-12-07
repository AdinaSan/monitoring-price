import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { i18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/render";
import { OfflineBanner } from "./OfflineBanner";

function goOffline(offline: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(!offline);
  act(() => {
    window.dispatchEvent(new Event(offline ? "offline" : "online"));
  });
}

describe("OfflineBanner (AD-5.10)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("появляется без сети и пропадает, когда связь вернулась", () => {
    renderWithProviders(<OfflineBanner />);
    expect(screen.queryByText(i18n.t("states.offline_title"))).toBeNull();
    goOffline(true);
    expect(screen.getByText(i18n.t("states.offline_title"))).toBeInTheDocument();
    goOffline(false);
    expect(screen.queryByText(i18n.t("states.offline_title"))).toBeNull();
  });
});
