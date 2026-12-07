/** Сценарии dev-мока API Mini App (`VITE_API_MOCK_SCENARIO`). */
export const MOCK_SCENARIOS = [
  "active",
  "active-no-language",
  "not-registered",
  "revoked",
  "revoked-no-phone",
  "invalid",
  "network-error",
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];
