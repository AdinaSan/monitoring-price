import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Banner, ChoiceCheckbox, ChoiceList } from "@pm/ui";
import { bazaarAverage } from "@/entities/sku";
import { usePriceFormatter } from "@/shared/i18n/use-locale";
import { toAmount } from "../model/price-input";
import type { RowEditor } from "../model/use-row-editor";
import { PriceInputField } from "./price-input-field";

export interface BazaarFieldsProps {
  editor: RowEditor;
}

/**
 * Базар (макет CardBazaar, WA-4.02): продавцы называют разные цены — оператор вносит самую низкую
 * и самую высокую, в индекс идёт средняя. Без диапазона — обычная цена на полке.
 */
export function BazaarFields({ editor }: BazaarFieldsProps) {
  const { t } = useTranslation();
  const price = usePriceFormatter();
  const { form } = editor;
  const range = form.watch("bazaarRange");
  const min = toAmount(form.watch("bazaarMin"));
  const max = toAmount(form.watch("bazaarMax"));
  const average = min !== null && max !== null && min <= max ? bazaarAverage({ min, max }) : null;

  return (
    <div className="flex flex-col gap-2">
      <Controller
        control={form.control}
        name="bazaarRange"
        render={({ field }) => (
          <ChoiceList>
            <ChoiceCheckbox
              label={t("app.card.bazaar_range")}
              meta={t("app.card.bazaar_range_hint")}
              checked={field.value}
              disabled={editor.readOnly}
              onCheckedChange={(checked) => {
                field.onChange(checked === true);
                editor.flush();
              }}
            />
          </ChoiceList>
        )}
      />
      {range ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <PriceInputField editor={editor} name="bazaarMin" label={t("app.card.bazaar_min")} />
            <PriceInputField editor={editor} name="bazaarMax" label={t("app.card.bazaar_max")} />
          </div>
          <Banner
            variant="info"
            title={t("app.card.bazaar_avg", {
              price: average === null ? t("app.card.no_value") : price(average),
            })}
          >
            {t("app.card.bazaar_avg_hint")}
          </Banner>
        </div>
      ) : null}
    </div>
  );
}
