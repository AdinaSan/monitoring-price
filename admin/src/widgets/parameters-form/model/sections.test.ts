import { describe, expect, it } from "vitest";
import { currentTestAdminApi } from "@/test/api-double";
import { signIn } from "@/test/sign-in";
import { PARAMETER_SECTIONS, sectionItems } from "./sections";

describe("Разделы параметров", () => {
  it("каждый параметр сервера попадает ровно в один раздел", async () => {
    await signIn("r.saidov");
    const parameters = await currentTestAdminApi().listParameters();
    const shown = PARAMETER_SECTIONS.flatMap((section) => sectionItems(parameters, section));
    expect(shown.map((item) => item.key).toSorted()).toEqual(
      parameters.map((item) => item.key).toSorted(),
    );
    for (const section of PARAMETER_SECTIONS) {
      expect(sectionItems(parameters, section).length, section).toBeGreaterThan(0);
    }
  });
});
