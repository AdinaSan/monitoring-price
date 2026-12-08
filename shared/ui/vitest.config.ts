import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Юнит-тесты кита: `bun run test` из shared/ui.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
});
