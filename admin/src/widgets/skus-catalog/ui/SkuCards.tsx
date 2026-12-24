import { Card, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { formatPack, SkuSetTags } from "@/entities/catalog";
import { ArchivedTag } from "@/shared/ui";
import { SkuRowMenu } from "./SkuRowMenu";
import type { SkuListProps } from "./sku-list-props";

/** Карточки SKU для телефона вместо таблицы (design-review-S0, П-3). */
export function SkuCards({ skus, canManage, onAction }: SkuListProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3">
      {skus.map((sku) => (
        <li key={sku.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-body-strong break-words">{sku.name}</p>
                <p className="text-label text-text-secondary tnum">{sku.code}</p>
              </div>
              {canManage ? <SkuRowMenu sku={sku} onAction={onAction} /> : null}
            </div>
            <SkuSetTags sets={sku.sets} />
            <div className="flex flex-wrap gap-2">
              <StatusTag status="unchecked" icon={false}>
                {t(`catalog.source_${sku.source}`)}
              </StatusTag>
              {sku.ean ? null : <StatusTag status="warning">{t("catalog.no_ean")}</StatusTag>}
              {sku.archived_at ? <ArchivedTag /> : null}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
              <dt className="text-text-secondary">{t("catalog.col_category")}</dt>
              <dd className="break-words">{sku.category?.name_ru ?? "—"}</dd>
              <dt className="text-text-secondary">{t("catalog.col_brand")}</dt>
              <dd className="break-words">{sku.brand ?? t("catalog.no_brand")}</dd>
              <dt className="text-text-secondary">{t("catalog.col_pack")}</dt>
              <dd>{formatPack(sku, t)}</dd>
              <dt className="text-text-secondary">{t("catalog.col_baskets")}</dt>
              <dd className="tnum">{sku.baskets_count}</dd>
              {sku.ean ? (
                <>
                  <dt className="text-text-secondary">{t("catalog.col_ean")}</dt>
                  <dd className="tnum">{sku.ean}</dd>
                </>
              ) : null}
              {sku.spec ? (
                <>
                  <dt className="text-text-secondary">{t("catalog.spec")}</dt>
                  <dd className="break-words">{sku.spec}</dd>
                </>
              ) : null}
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );
}
