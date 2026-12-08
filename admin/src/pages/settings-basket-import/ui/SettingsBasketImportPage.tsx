import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useBasket } from "@/entities/basket";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { basketPath } from "@/shared/config/routes";
import { BackLink, PageTitle, QueryErrorState } from "@/shared/ui";

/** Загрузка новой версии корзины из xlsx (AD-2.04); новая версия пойдёт в следующую волну. */
export function SettingsBasketImportPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const basket = useBasket(id);
  if (basket.error) {
    return (
      <QueryErrorState error={basket.error} onRetry={() => void basket.refetch()} variant="block" />
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <BackLink to={basketPath(id)}>{basket.data?.name ?? t("xlsx_import.back_basket")}</BackLink>
      <PageTitle size="sub">{t("xlsx_import.title_basket")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("xlsx_import.lead_basket")}</p>
      <p className="text-label text-text-secondary">{t("baskets.rule_next_wave")}</p>
      <XlsxImportFlow kind={{ type: "basket", basketId: id }} />
    </div>
  );
}
