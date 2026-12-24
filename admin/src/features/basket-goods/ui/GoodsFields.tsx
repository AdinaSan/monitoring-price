import { appIcons, Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { MissingDataNote, setName } from "@/entities/basket";
import type { BasketKind, CompositionCounts } from "@/shared/api";
import { directorySet, isOwnList, type Goods } from "../model/goods";
import { SetGoods } from "./SetGoods";
import { OwnListFields } from "./OwnListFields";

interface GoodsFieldsProps {
  kind: BasketKind;
  goods: Goods;
  counts: CompositionCounts | undefined;
  onChange: (goods: Goods) => void;
}

/** Товары выбранного источника: что в наборе или выбор своего списка, и каких данных не хватает. */
export function GoodsFields({ kind, goods, counts, onChange }: GoodsFieldsProps) {
  const { t } = useTranslation();
  const set = directorySet(kind, goods);
  const name = set === null ? "" : setName(set, t);
  return (
    <>
      {set !== null && counts ? (
        counts.skus > 0 ? (
          <Banner
            icon={appIcons.success}
            title={t("basket_wizard.set_note", { set: name, count: counts.skus })}
          >
            {t("basket_wizard.set_note_text", { set: name })}
          </Banner>
        ) : (
          <Banner variant="warning">{t("basket_wizard.set_empty", { set: name })}</Banner>
        )
      ) : null}
      {counts ? <MissingDataNote counts={counts} /> : null}
      {set !== null && counts && counts.skus > 0 ? <SetGoods key={set} set={set} /> : null}
      {isOwnList(kind, goods) ? (
        <OwnListFields value={goods.skus} onChange={(skus) => onChange({ ...goods, skus })} />
      ) : null}
    </>
  );
}
