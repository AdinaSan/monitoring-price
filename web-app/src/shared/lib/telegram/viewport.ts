import {
  backButton,
  closingBehavior,
  miniApp,
  swipeBehavior,
  viewport,
} from "@telegram-apps/sdk-react";

/**
 * Монтирует компоненты SDK, раскрывает Mini App на всю высоту и привязывает размеры viewport и safe area
 * к CSS-переменным `--tg-viewport-*` (используются утилитами `pt-safe` / `pb-safe` из `@pm/design-system`).
 * Недоступные в версии клиента компоненты тихо пропускаются.
 */
export async function mountTelegramComponents(): Promise<void> {
  backButton.mount.ifAvailable();
  closingBehavior.mount.ifAvailable();
  miniApp.mountSync.ifAvailable();
  swipeBehavior.mount.ifAvailable();
  if (viewport.mount.isAvailable()) {
    await viewport.mount();
    viewport.bindCssVars.ifAvailable();
    viewport.expand.ifAvailable();
  }
}
