import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { SkusCatalog } from "@/widgets/skus-catalog";

/** Справочник SKU (AD-2.02): единый список товаров, из которого собираются корзины. */
export function SettingsSkusPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_skus")}</PageTitle>
      <SkusCatalog />
    </div>
  );
}
