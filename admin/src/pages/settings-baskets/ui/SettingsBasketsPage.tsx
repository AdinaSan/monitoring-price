import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";
import { BasketsList } from "@/widgets/baskets-list";

/** Корзины (AD-2.03): список с расписанием, версией, конкурентами и датой следующей волны. */
export function SettingsBasketsPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <PageTitle size="sub">{t("sections.settings_baskets")}</PageTitle>
      <BasketsList />
    </div>
  );
}
