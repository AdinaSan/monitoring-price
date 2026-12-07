// Фасад над Telegram SDK: фичи и страницы импортируют только отсюда, SDK напрямую — никогда.
export { hideBackButton, onBackButtonClick, showBackButton } from "./back-button";
export {
  applyChromeColors,
  setClosingConfirmation,
  setVerticalSwipes,
  type ChromeColors,
  type TelegramColor,
} from "./chrome";
export { readCloudItem, writeCloudItem } from "./cloud-storage";
export { haptics, type ImpactStyle, type NotificationKind } from "./haptics";
export {
  closeMiniApp,
  detectTelegram,
  getInitDataRaw,
  getStartParam,
  getTelegramLanguageCode,
  initTelegramSdk,
  signalTelegramReady,
} from "./runtime";
export { mountTelegramComponents } from "./viewport";
