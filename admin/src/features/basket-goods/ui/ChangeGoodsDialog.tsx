import { Banner, toast } from "@pm/ui";
import { useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { useChangeComposition } from "@/entities/basket";
import { COMPOSITION_LIST_MAX, describeError, type Basket } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { goodsProblem, goodsRequest, type Goods } from "../model/goods";
import { useBasketGoods } from "../model/use-basket-goods";
import { useGoodsCounts } from "../model/use-goods-counts";
import { GoodsFields } from "./GoodsFields";
import { SetChips } from "./SetChips";

const FORM_ID = "basket-goods-form";

interface ChangeGoodsFormProps {
  basket: Basket;
  initial: Goods;
  onSave: (goods: Goods) => void;
}

function ChangeGoodsForm({ basket, initial, onSave }: ChangeGoodsFormProps) {
  const { t } = useTranslation();
  const [goods, setGoods] = useState(initial);
  const [tried, setTried] = useState(false);
  const counts = useGoodsCounts(basket.kind, goods);
  const problem = goodsProblem(basket.kind, goods);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setTried(true);
    if (problem === null) onSave(goods);
  };

  return (
    <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
      {tried && problem !== null ? (
        <Banner variant="error">
          {t(`basket_wizard.${problem}`, { max: COMPOSITION_LIST_MAX })}
        </Banner>
      ) : null}
      {basket.composition === "file" && basket.active_version !== null ? (
        <Banner>{t("basket_wizard.change_from_file")}</Banner>
      ) : null}
      {basket.kind === "regular" ? (
        <SetChips value={goods.set} onChange={(set) => setGoods({ ...goods, set })} />
      ) : null}
      <GoodsFields kind={basket.kind} goods={goods} counts={counts} onChange={setGoods} />
    </form>
  );
}

interface ChangeGoodsDialogProps {
  basket: Basket;
  onClose: () => void;
}

/** «Изменить состав»: тот же выбор товаров, что в мастере; новый состав действует со следующего сбора. */
export function ChangeGoodsDialog({ basket, onClose }: ChangeGoodsDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const goods = useBasketGoods(basket);
  const change = useChangeComposition(basket.id);

  const save = async (next: Goods) => {
    const request = goodsRequest(basket.kind, next);
    if (request === null) return;
    try {
      await change.mutateAsync(request);
      toast.success(t("basket_wizard.goods_saved"));
      onClose();
    } catch {
      // Текст ошибки показывает плашка над формой.
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t("basket_wizard.change_goods")}
      formId={FORM_ID}
      submitLabel={t("settings_common.save")}
      pending={change.isPending}
      size="lg"
    >
      <div className="flex flex-col gap-4">
        {change.error ? (
          <Banner variant="error">{describeError(change.error, locale)}</Banner>
        ) : null}
        {goods.isPending ? <RowsSkeleton /> : null}
        {goods.error ? (
          <QueryErrorState error={goods.error} onRetry={() => void goods.refetch()} />
        ) : null}
        {goods.data ? (
          <ChangeGoodsForm
            basket={basket}
            initial={goods.data}
            onSave={(next) => void save(next)}
          />
        ) : null}
      </div>
    </FormDialog>
  );
}
