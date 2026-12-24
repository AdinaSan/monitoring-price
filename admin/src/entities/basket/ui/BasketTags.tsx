import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { Basket } from "@/shared/api";
import { ArchivedTag } from "@/shared/ui";

/** Тип корзины: «Регулярная» или «Разовая». */
export function BasketKindTag({ basket }: { basket: Pick<Basket, "kind"> }) {
  const { t } = useTranslation();
  return (
    <StatusTag status="variant" icon={false}>
      {t(`basket_wizard.kind_${basket.kind}`)}
    </StatusTag>
  );
}

/** Состояние корзины: «Запущена» — сроки действуют, «Черновик» — ещё нет, «Архив». */
export function BasketStateTag({ basket }: { basket: Pick<Basket, "schedule" | "archived_at"> }) {
  const { t } = useTranslation();
  if (basket.archived_at !== null) return <ArchivedTag />;
  return basket.schedule?.is_active === true ? (
    <StatusTag status="checked">{t("basket_wizard.state_launched")}</StatusTag>
  ) : (
    <StatusTag status="unchecked" icon={false}>
      {t("basket_wizard.state_draft")}
    </StatusTag>
  );
}
