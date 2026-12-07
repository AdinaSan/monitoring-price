import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Без `globals` Testing Library сам не размонтирует компоненты между тестами.
afterEach(() => {
  cleanup();
});
