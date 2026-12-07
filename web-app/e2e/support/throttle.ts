import type { Page } from "@playwright/test";

/** Бюджетный Android в Telegram: процессор в 4 раза медленнее ноутбука. */
const CPU_SLOWDOWN = 4;
/** Мобильная сеть 4G: задержка запроса и скорость, байт/с (≈ 20 Мбит/с вниз, 10 Мбит/с вверх). */
const NETWORK_LATENCY_MS = 60;
const DOWNLOAD_BYTES_PER_SEC = 2_500_000;
const UPLOAD_BYTES_PER_SEC = 1_250_000;

/**
 * Приближает профиль замеров к телефону оператора (CDP, только Chromium): медленный процессор и 4G.
 * Без этого локальная сборка на быстром ноутбуке скрывает цену тяжёлого бандла.
 */
export async function throttleToMidRangePhone(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: NETWORK_LATENCY_MS,
    downloadThroughput: DOWNLOAD_BYTES_PER_SEC,
    uploadThroughput: UPLOAD_BYTES_PER_SEC,
  });
}
