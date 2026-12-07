import { colors } from "@pm/design-system";
import { afterEach, describe, expect, it, vi } from "vitest";

const facade = vi.hoisted(() => ({ applyChromeColors: vi.fn() }));
vi.mock("@/shared/lib/telegram", () => facade);

import { applyLightTelegramTheme, TELEGRAM_CHROME_COLORS } from "./theme";

afterEach(() => {
  vi.clearAllMocks();
});

describe("applyLightTelegramTheme", () => {
  it("передаёт в Telegram цвета из токенов дизайн-системы", () => {
    applyLightTelegramTheme();
    expect(facade.applyChromeColors).toHaveBeenCalledWith({
      header: colors["surface-1"],
      background: colors["surface-1"],
      bottomBar: colors["surface-1"],
    });
  });

  it("использует только hex-значения токенов, без параметров темы Telegram", () => {
    for (const color of Object.values(TELEGRAM_CHROME_COLORS)) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
