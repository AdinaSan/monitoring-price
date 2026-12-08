import { describe, expect, it } from "vitest";
import { i18n } from "@/shared/i18n";
import { currentTestAdminApi } from "@/test/api-double";
import { signIn } from "@/test/sign-in";
import { WIDGET_REGISTRY } from "./registry";

describe("Реестр виджетов (AD-7.02)", () => {
  it("у каждого типа каталога есть запись реестра, название и описание на трёх языках", async () => {
    await signIn("r.saidov");
    const { items } = await currentTestAdminApi().getWidgetCatalog();
    expect(Object.keys(WIDGET_REGISTRY).sort()).toEqual(items.map((item) => item.type).sort());
    for (const lng of ["ru", "uz", "en"] as const) {
      for (const item of items) {
        expect(i18n.exists(item.title_key, { lng })).toBe(true);
        expect(i18n.exists(item.description_key, { lng })).toBe(true);
      }
    }
  });
});
