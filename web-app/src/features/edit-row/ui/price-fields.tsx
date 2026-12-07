import { useTranslation } from "react-i18next";
import { formatDelta } from "@pm/i18n";
import { cn } from "@pm/ui";
import { pricePerOurPack } from "@/entities/sku";
import type { AppRow } from "@/shared/api/contracts/collection";
import { useLocale, usePriceFormatter } from "@/shared/i18n/use-locale";
import { toAmount } from "../model/price-input";
import { priceDeltaPercent } from "../model/price-delta";
import { toQuantity } from "../model/quantity-input";
import type { RowEditor } from "../model/use-row-editor";
import { PriceInputField } from "./price-input-field";

export interface PriceFieldsProps {
  editor: RowEditor;
  row: AppRow;
}

/**
 * Цена на полке и регулярная. Под ценой на полке — отклонение от прошлой (жёлтым при предупреждении),
 * у аналога — пересчёт на нашу фасовку («900 г за 29 900 → 33 222 сум за 1 кг»).
 */
export function PriceFields({ editor, row }: PriceFieldsProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const price = usePriceFormatter();
  const { form } = editor;
  const shelf = toAmount(form.watch("shelfPrice"));
  const analog = form.watch("availability") === "analog";
  const qty = toQuantity(form.watch("analogQty"));
  const unit = form.watch("analogUnit");
  const perOurPack =
    analog && shelf !== null && qty !== null && unit !== ""
      ? pricePerOurPack(shelf, { qty, unit }, row.sku.pack)
      : null;
  const delta = priceDeltaPercent(perOurPack ?? shelf, row.previous);

  return (
    <div className="flex flex-col gap-2">
      <PriceInputField
        editor={editor}
        name="shelfPrice"
        label={t("sku.shelf")}
        below={
          <>
            {perOurPack !== null ? (
              <p className="text-label text-text-secondary tnum">
                {t("app.card.per_our_pack", { price: price(Math.round(perOurPack)) })}
              </p>
            ) : null}
            {delta !== null ? (
              <p
                className={cn(
                  "text-label tnum",
                  row.warnings.length > 0 ? "text-sku-warning-fg" : "text-text-secondary",
                )}
              >
                {t("app.card.vs_last", { delta: formatDelta(delta, locale, { unit: "percent" }) })}
              </p>
            ) : null}
          </>
        }
      />
      <PriceInputField editor={editor} name="regularPrice" label={t("sku.regular")} />
    </div>
  );
}
