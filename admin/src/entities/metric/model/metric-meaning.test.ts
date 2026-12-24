import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { signIn } from "@/test/sign-in";
import { metricMeaning } from "./metric-meaning";

describe("объяснение метрики", () => {
  it("есть у каждой стандартной метрики сервера; у своей и изменённой — нет", async () => {
    await signIn("r.saidov");
    const metrics = await currentTestAdminApi().listMetrics();
    for (const metric of metrics) {
      expect(metricMeaning(metric, i18n.t), metric.code).not.toBeNull();
      expect(metricMeaning({ ...metric, is_customized: true }, i18n.t)).toBeNull();
      expect(metricMeaning({ ...metric, is_standard: false }, i18n.t)).toBeNull();
    }
  });
});
