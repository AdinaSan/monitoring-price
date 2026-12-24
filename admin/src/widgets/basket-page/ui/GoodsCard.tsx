import { Banner, Button, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import {
  goodsSource,
  MissingDataNote,
  useBasketComposition,
  useChangeComposition,
} from "@/entities/basket";
import { describeError, type Basket, type BasketCompositionState } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { PartCard } from "./PartCard";

/** Состав в справочнике изменился: что поменяется перед следующим сбором и «Обновить состав сейчас». */
function PendingChanges({
  basket,
  pending,
  canEdit,
}: {
  basket: Basket;
  pending: NonNullable<BasketCompositionState["pending"]>;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const refresh = useChangeComposition(basket.id);
  const changes = [
    ...(pending.added > 0 ? [`+${String(pending.added)}`] : []),
    ...(pending.removed > 0 ? [`−${String(pending.removed)}`] : []),
  ].join(", ");
  const run = async () => {
    try {
      await refresh.mutateAsync(null);
      toast.success(t("basket_wizard.refreshed"));
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };
  return (
    <Banner
      action={
        canEdit ? (
          <Button variant="link" loading={refresh.isPending} onClick={() => void run()}>
            {t("basket_wizard.refresh")}
          </Button>
        ) : undefined
      }
    >
      {changes === "" ? t("basket_wizard.pending_values") : t("basket_wizard.pending", { changes })}
    </Banner>
  );
}

interface GoodsCardProps {
  basket: Basket;
  /** Состав и его изменения видит тот, кто управляет настройками; остальным хватает сводки. */
  canManage: boolean;
  canEdit: boolean;
  onChange: () => void;
}

/** «Что проверяем»: откуда состав и сколько SKU, чего не хватает и что изменится к следующему сбору. */
export function GoodsCard({ basket, canManage, canEdit, onChange }: GoodsCardProps) {
  const { t } = useTranslation();
  const composition = useBasketComposition(basket.id, canManage);
  const { active_version: version } = basket;
  const { counts = null, pending = null } = composition.data ?? {};
  const fromFile = basket.composition === "file";
  const skus = counts?.skus ?? version?.items_count;
  return (
    <PartCard
      part="what"
      actionLabel={t("basket_wizard.change_goods")}
      onAction={canEdit ? onChange : undefined}
    >
      <p className="text-body">
        <MetaParts
          parts={[
            goodsSource(basket, t),
            fromFile && version
              ? t("basket_wizard.source_version", { version: version.version })
              : null,
            skus === undefined ? null : t("basket_wizard.sku_count", { count: skus }),
          ]}
        />
      </p>
      {composition.error ? (
        <QueryErrorState error={composition.error} onRetry={() => void composition.refetch()} />
      ) : null}
      {counts ? <MissingDataNote counts={counts} /> : null}
      {pending?.values_changed && version !== null ? (
        <PendingChanges basket={basket} pending={pending} canEdit={canEdit} />
      ) : null}
    </PartCard>
  );
}
