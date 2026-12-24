import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { CompositionCounts } from "@/shared/api";

/**
 * Каким SKU не хватает нашей цены или продаж. Сервер считает их отдельно, и один SKU может попасть
 * в оба числа, поэтому общее число не показываем.
 */
export function MissingDataNote({ counts }: { counts: CompositionCounts }) {
  const { t } = useTranslation();
  const { without_price: price, without_sales: sales } = counts;
  if (price === 0 && sales === 0) return null;
  const title =
    price > 0 && sales > 0
      ? t("basket_wizard.missing_both", { price, sales })
      : price > 0
        ? t("basket_wizard.missing_price", { count: price })
        : t("basket_wizard.missing_sales", { count: sales });
  return (
    <Banner variant="warning" title={title}>
      {t("basket_wizard.missing_text")}
    </Banner>
  );
}
