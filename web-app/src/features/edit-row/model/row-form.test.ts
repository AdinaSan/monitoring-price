import { describe, expect, it } from "vitest";
import { toPatchBody } from "@/entities/sku";
import { buildRows } from "@/shared/api/collection/mock/fixtures-rows";
import { formToDraft, rowToFormValues } from "./row-form-mapping";
import { ROW_FORM_ERROR, rowFormSchema, type RowFormValues } from "./row-form-schema";

const NO_COLLECTED = { collected: 0, rework: 0, withOfficeChecked: false };
const [first] = buildRows("t1", 1, NO_COLLECTED);
if (!first) throw new Error("нет строки фикстуры");
const row = first;

function form(patch: Partial<RowFormValues>, isBazaar = false): RowFormValues {
  return { ...rowToFormValues(row, isBazaar), ...patch };
}

function errorsOf(values: RowFormValues): string[] {
  const parsed = rowFormSchema.safeParse(values);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
}

describe("row form: analog, bazaar, promo (WA-4.01–4.03)", () => {
  it("an analog needs a brand and a pack; then it goes to the server with its pack", () => {
    expect(
      errorsOf(form({ availability: "analog", shelfPrice: "29900", analogBrand: "" })),
    ).toEqual([ROW_FORM_ERROR.ANALOG_BRAND_REQUIRED, ROW_FORM_ERROR.ANALOG_PACK_REQUIRED]);
    const values = form({
      availability: "analog",
      shelfPrice: "29900",
      analogBrand: " Devzira Gold ",
      analogQty: "0,9",
      analogUnit: "kg",
    });
    expect(errorsOf(values)).toEqual([]);
    const draft = formToDraft(values);
    if (!draft) throw new Error("черновик не собран");
    expect(toPatchBody(draft, 3)).toMatchObject({
      version: 3,
      availability: "analog",
      shelf_price: 29_900,
      analog: { brand: "Devzira Gold", pack_qty: 0.9, pack_unit: "kg", description: null },
    });
  });

  it("a bazaar range replaces the shelf price; min above max is an error", () => {
    expect(
      errorsOf(form({ availability: "in", bazaarMin: "8000", bazaarMax: "6000" }, true)),
    ).toEqual([ROW_FORM_ERROR.BAZAAR_MIN_ABOVE_MAX]);
    const draft = formToDraft(
      form({ availability: "in", bazaarMin: "6000", bazaarMax: "8000" }, true),
    );
    if (!draft) throw new Error("черновик не собран");
    const body = toPatchBody(draft, 1);
    expect(body).toMatchObject({
      availability: "in",
      bazaar: { min_price: 6_000, max_price: 8_000 },
    });
    expect(body).not.toHaveProperty("shelf_price");
  });

  it("the card price cannot exceed the shelf price and is sent with the promo", () => {
    expect(errorsOf(form({ availability: "in", shelfPrice: "15990", cardPrice: "16990" }))).toEqual(
      [ROW_FORM_ERROR.CARD_ABOVE_SHELF],
    );
    const draft = formToDraft(
      form({
        availability: "in",
        shelfPrice: "15990",
        cardPrice: "13990",
        promoTypeId: "promo-card",
      }),
    );
    if (!draft) throw new Error("черновик не собран");
    expect(toPatchBody(draft, 1)).toMatchObject({
      promo: { type_id: "promo-card", until: null, card_price: 13_990 },
    });
  });

  it("out of stock sends no prices, analog or promo", () => {
    const draft = formToDraft(form({ availability: "oos", shelfPrice: "100", cardPrice: "90" }));
    if (!draft) throw new Error("черновик не собран");
    expect(toPatchBody(draft, 1)).toEqual({ version: 1, availability: "oos", comment: null });
  });
});
