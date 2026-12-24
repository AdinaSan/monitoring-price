import { Banner } from "@pm/ui";
import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";
import { useCanManageSettings } from "@/entities/session";
import { ChangeGoodsDialog } from "@/features/basket-goods";
import { BasketWavesSection } from "@/features/basket-waves";
import { UncollectedChains } from "@/features/manage-basket-competitors";
import type { Basket } from "@/shared/api";
import { PARTS, type Part } from "../model/readiness";
import { BasketHeader } from "./BasketHeader";
import { BasketHistory } from "./BasketHistory";
import { BasketReadiness } from "./BasketReadiness";
import { DraftBanner } from "./DraftBanner";
import { GoodsCard } from "./GoodsCard";
import { PartCard } from "./PartCard";
import { PartEditor } from "./PartEditor";
import { WhenSummary, WhereSummary, WhoSummary } from "./PartSummary";

const SUMMARY = { where: WhereSummary, who: WhoSummary, when: WhenSummary } as const;

/**
 * Страница корзины (AD-2.03): «Что», «Где», «Кто», «Когда» карточками, как шаги мастера, ниже — состав
 * и сборы. «Изменить» раскрывает редактор части под её рядом; запись — суперадмин и только в действующей корзине.
 */
export function BasketPage({ basket }: { basket: Basket }) {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const canEdit = canManage && basket.archived_at === null;
  const [opened, setOpened] = useState<Exclude<Part, "what"> | null>(null);
  const [changingGoods, setChangingGoods] = useState(false);
  const open = (part: Part) => {
    if (part === "what") setChangingGoods(true);
    else setOpened(part);
  };

  return (
    <div className="flex flex-col gap-5">
      <BasketHeader basket={basket} canManage={canManage} />
      {canEdit ? (
        <>
          {basket.schedule?.is_active === true ? null : <DraftBanner basket={basket} />}
          <UncollectedChains basket={basket} />
          <BasketReadiness basket={basket} onOpen={open} />
          <Banner variant="info">{t("baskets.rule_next_wave")}</Banner>
        </>
      ) : null}
      {/* `dense`: редактор во всю ширину встаёт под рядом, а соседняя карточка остаётся рядом со своей. */}
      <div className="grid grid-flow-row-dense grid-cols-1 gap-5 lg:grid-cols-2">
        {PARTS.map((part) => {
          if (part === "what") {
            return (
              <GoodsCard
                key={part}
                basket={basket}
                canManage={canManage}
                canEdit={canEdit}
                onChange={() => setChangingGoods(true)}
              />
            );
          }
          const Summary = SUMMARY[part];
          const expanded = opened === part;
          const closedLabel = canEdit ? "basket_wizard.edit" : "basket_wizard.show";
          return (
            <Fragment key={part}>
              <PartCard
                part={part}
                expanded={expanded}
                actionLabel={t(expanded ? "basket_wizard.hide" : closedLabel)}
                onAction={() => setOpened(expanded ? null : part)}
              >
                <Summary basket={basket} />
              </PartCard>
              {expanded ? <PartEditor part={part} basket={basket} canEdit={canEdit} /> : null}
            </Fragment>
          );
        })}
      </div>
      <BasketHistory basket={basket} canManage={canManage} />
      <BasketWavesSection basket={basket} canManage={canManage} />
      {changingGoods ? (
        <ChangeGoodsDialog basket={basket} onClose={() => setChangingGoods(false)} />
      ) : null}
    </div>
  );
}
