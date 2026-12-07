import { createServer } from "node:net";
import { defineConfig, devices } from "@playwright/test";

const DESKTOP_VIEWPORT = { width: 1440, height: 900 } as const;
const MOBILE_VIEWPORT = { width: 375, height: 812 } as const;
const WEB_SERVER_TIMEOUT_MS = 120_000;
const EXPECT_TIMEOUT_MS = 10_000;
const TEST_TIMEOUT_MS = 45_000;
const RETRIES_ON_CI = 1;

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

/** Воркеры заново читают конфиг: порт выбирается один раз и передаётся им через окружение. */
const PORT_KEY = "E2E_PORT_ADMIN";
const port = Number(process.env[PORT_KEY] ?? (await findFreePort()));
process.env[PORT_KEY] = String(port);
const baseURL = `http://127.0.0.1:${String(port)}`;

/**
 * E2E админки (AD-6.01): dev-сервер с моком API (данные в памяти страницы, у каждого теста свой
 * браузерный контекст — свежий мок), два профиля — десктоп и телефон (шторки вместо диалогов).
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? RETRIES_ON_CI : 0,
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure", locale: "ru-RU" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: DESKTOP_VIEWPORT },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: MOBILE_VIEWPORT, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: `bunx vite --host 127.0.0.1 --port ${String(port)} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: WEB_SERVER_TIMEOUT_MS,
    env: { VITE_API_MOCK: "true" },
  },
});
