import { Card } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SkuSetTags } from "@/entities/catalog";
import { MetaParts } from "@/shared/ui";
import { SkuIdentity } from "./SkuIdentity";
import { SkuRowMenu } from "./SkuRowMenu";
import { canOpenSku, type SkuListProps } from "./sku-list-props";

/** Карточки SKU для телефона вместо таблицы (design-review-S0, П-3). */
export function SkuCards({ skus, canManage, onAction }: SkuListProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-2">
      {skus.map((sku) => (
        <li key={sku.id}>
          <Card className="gap-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <SkuIdentity
                  sku={sku}
                  onOpen={canOpenSku(sku, canManage) ? () => onAction("edit", sku) : null}
                />
              </div>
              {canManage ? <SkuRowMenu sku={sku} onAction={onAction} /> : null}
            </div>
            <p className="text-label text-text-secondary">
              <MetaParts
                parts={[
                  sku.category?.name_ru,
                  sku.ean ?? t("catalog.no_ean"),
                  `${t("catalog.col_baskets")}: ${String(sku.baskets_count)}`,
                ]}
              />
            </p>
            <SkuSetTags sets={sku.sets} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
