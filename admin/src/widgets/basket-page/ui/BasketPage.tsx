import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useCanManageSettings } from "@/entities/session";
import { BasketOperatorsSection } from "@/features/basket-operators";
import { BasketWavesSection } from "@/features/basket-waves";
import { ScheduleSection } from "@/features/edit-basket-schedule";
import { CompetitorsSection, UncollectedChains } from "@/features/manage-basket-competitors";
import { StoresSection } from "@/features/manage-basket-stores";
import { RegionStoresSection } from "@/features/manage-region-stores";
import type { Basket } from "@/shared/api";
import { BasketVersions } from "@/widgets/basket-versions";
import { SECTION_ID } from "../model/sections";
import { BasketHeader } from "./BasketHeader";
import { BasketReadiness } from "./BasketReadiness";

/** Отступ сверху при переходе к разделу по ссылке: шапка не перекрывает заголовок. */
const ANCHOR_CLASS = "min-w-0 scroll-mt-24";

/** Страница корзины (AD-2.03): что осталось настроить, сроки, операторы, маркеты, конкуренты, версии и волны; запись — суперадмин и только в действующей корзине. */
export function BasketPage({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const canEdit = canManage && basket.archived_at === null;
  return (
    <div className="flex flex-col gap-5">
      <BasketHeader basket={basket} canManage={canManage} />
      {canEdit ? (
        <>
          <UncollectedChains basket={basket} />
          <BasketReadiness basket={basket} />
          <Banner variant="info">{t("baskets.rule_next_wave")}</Banner>
        </>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <div id={SECTION_ID.schedule} className={ANCHOR_CLASS}>
          <ScheduleSection
            key={basket.schedule?.updated_at ?? "new"}
            basket={basket}
            canEdit={canEdit}
          />
        </div>
        <div id={SECTION_ID.operators} className={ANCHOR_CLASS}>
          <BasketOperatorsSection basket={basket} canEdit={canEdit} />
        </div>
      </div>
      <div id={SECTION_ID.stores} className={ANCHOR_CLASS}>
        <StoresSection basket={basket} canEdit={canEdit} />
      </div>
      <div id={SECTION_ID.competitors} className={ANCHOR_CLASS}>
        <CompetitorsSection basket={basket} canEdit={canEdit} />
      </div>
      <RegionStoresSection basket={basket} canEdit={canEdit} />
      <BasketVersions basket={basket} canManage={canManage} />
      <BasketWavesSection basket={basket} canManage={canManage} />
    </div>
  );
}
