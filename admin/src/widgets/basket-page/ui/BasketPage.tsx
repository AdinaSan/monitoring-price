import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCanManageSettings } from "@/entities/session";
import { BasketWavesSection } from "@/features/basket-waves";
import { ScheduleSection } from "@/features/edit-basket-schedule";
import { CompetitorsSection } from "@/features/manage-basket-competitors";
import { StoresSection } from "@/features/manage-basket-stores";
import { RegionStoresSection } from "@/features/manage-region-stores";
import type { Basket } from "@/shared/api";
import { BasketVersions } from "@/widgets/basket-versions";
import { BasketHeader } from "./BasketHeader";

/** Страница корзины (AD-2.03): расписание, конкуренты, маркеты, версии и волны; запись — суперадмин и только в действующей корзине. */
export function BasketPage({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const canEdit = canManage && basket.archived_at === null;
  return (
    <div className="flex flex-col gap-5">
      <BasketHeader basket={basket} canManage={canManage} />
      {canEdit ? <Banner variant="info">{t("baskets.rule_next_wave")}</Banner> : null}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <ScheduleSection key={basket.updated_at} basket={basket} canEdit={canEdit} />
        <CompetitorsSection basket={basket} canEdit={canEdit} />
      </div>
      <StoresSection basket={basket} canEdit={canEdit} />
      <RegionStoresSection basket={basket} canEdit={canEdit} />
      <BasketVersions basket={basket} canManage={canManage} />
      <BasketWavesSection basket={basket} canManage={canManage} />
    </div>
  );
}
