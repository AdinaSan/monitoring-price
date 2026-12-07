import { colors } from "@pm/design-system";
import { applyChromeColors, type ChromeColors } from "@/shared/lib/telegram";

/**
 * Цвета хрома Telegram из токенов (Q-13: всегда светлая тема): шапка, фон и нижняя панель — `surface-1`,
 * как фон Mini App и панель действий. Параметры темы Telegram (в том числе тёмной) игнорируются.
 */
export const TELEGRAM_CHROME_COLORS: ChromeColors = {
  header: colors["surface-1"],
  background: colors["surface-1"],
  bottomBar: colors["surface-1"],
};

export function applyLightTelegramTheme(): void {
  applyChromeColors(TELEGRAM_CHROME_COLORS);
}
