import { createServer } from "node:net";
import { defineConfig, devices } from "@playwright/test";

const MOBILE_VIEWPORT = { width: 375, height: 812 } as const;
const WEB_SERVER_TIMEOUT_MS = 120_000;
const EXPECT_TIMEOUT_MS = 10_000;
const TEST_TIMEOUT_MS = 45_000;
const RETRIES_ON_CI = 1;
/** Задержка ответов мока: небольшая, но не нулевая — видны состояния «Сохраняем…» и загрузки. */
const MOCK_LATENCY_MS = "120";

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

/**
 * Воркеры заново читают конфиг: порты выбираются один раз и передаются им через окружение.
 * Сценарии мока выбираются при старте dev-сервера, поэтому «блокировка истекла» живёт на своём сервере.
 */
async function portFor(name: string): Promise<number> {
  const key = `E2E_PORT_${name}`;
  const port = Number(process.env[key] ?? (await findFreePort()));
  process.env[key] = String(port);
  return port;
}

const mainPort = await portFor("MAIN");
const lockLostPort = await portFor("LOCK_LOST");
const perfPort = await portFor("PERF");
const origin = (port: number) => `http://127.0.0.1:${port}`;

const MOCK_ENV = {
  VITE_API_MOCK: "true",
  VITE_API_MOCK_LATENCY_MS: MOCK_LATENCY_MS,
  // Без языка в профиле интерфейс берёт язык Telegram (ru), а не «uz» оператора мока.
  VITE_API_MOCK_SCENARIO: "active-no-language",
  VITE_MOCK_TELEGRAM_LANGUAGE: "ru",
};

function devServer(port: number, collectionScenario: string) {
  return {
    command: `bunx vite --host 127.0.0.1 --port ${port} --strictPort --bypass-lock`,
    url: origin(port),
    reuseExistingServer: false,
    timeout: WEB_SERVER_TIMEOUT_MS,
    env: { ...MOCK_ENV, VITE_API_MOCK_COLLECTION_SCENARIO: collectionScenario },
  };
}

/** Боевая сборка с моком: сначала `vite build`, затем `vite preview` (замеры WA-6.02). */
function previewServer(port: number) {
  const config = "-c vite.e2e.config.ts";
  return {
    ...devServer(port, "normal"),
    command: `bunx vite build ${config} && bunx vite preview ${config} --host 127.0.0.1 --port ${port} --strictPort`,
  };
}

const LOCK_LOST_SPEC = "**/lock-lost.e2e.ts";
const PERF_SPEC = "**/perf.e2e.ts";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? RETRIES_ON_CI : 0,
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  reporter: process.env.CI ? "github" : "list",
  use: {
    ...devices["Pixel 7"],
    viewport: MOBILE_VIEWPORT,
    hasTouch: true,
    isMobile: true,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      testIgnore: [LOCK_LOST_SPEC, PERF_SPEC],
      use: { baseURL: origin(mainPort) },
    },
    {
      name: "mobile-lock-lost",
      testMatch: LOCK_LOST_SPEC,
      use: { baseURL: origin(lockLostPort) },
    },
    {
      // Замеры идут после функциональных тестов и по одному: параллельная нагрузка исказила бы время.
      name: "mobile-perf",
      testMatch: PERF_SPEC,
      fullyParallel: false,
      dependencies: ["mobile", "mobile-lock-lost"],
      use: { baseURL: origin(perfPort) },
    },
  ],
  webServer: [
    devServer(mainPort, "normal"),
    devServer(lockLostPort, "lock-lost"),
    previewServer(perfPort),
  ],
});
