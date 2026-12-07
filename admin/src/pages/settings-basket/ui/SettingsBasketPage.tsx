import { appIcons, EmptyState, Skeleton } from "@pm/ui";
import { isApiError } from "@pm/api-client";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useBasket } from "@/entities/basket";
import { QueryErrorState } from "@/shared/ui";
import { BasketPage } from "@/widgets/basket-page";

const HTTP_NOT_FOUND = 404;

/** Корзина `/settings/baskets/:id`: загрузка, «не найдена», ошибка с повтором, страница корзины. */
export function SettingsBasketPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const basket = useBasket(id);
  if (basket.isPending)
    return <Skeleton role="status" aria-label={t("common.loading")} className="h-64" />;
  if (isApiError(basket.error) && basket.error.status === HTTP_NOT_FOUND) {
    return (
      <EmptyState
        icon={appIcons.basket}
        title={t("baskets.not_found_title")}
        description={t("baskets.not_found_text")}
      />
    );
  }
  if (basket.error) {
    return (
      <QueryErrorState error={basket.error} onRetry={() => void basket.refetch()} variant="block" />
    );
  }
  return <BasketPage basket={basket.data} />;
}
