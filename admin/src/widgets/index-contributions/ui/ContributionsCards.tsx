import { cn } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SkuLink } from "@/entities/link";
import {
  ChainName,
  deviationTone,
  formatContribution,
  formatDeviation,
  formatWeight,
  PI_TONE_CLASS,
} from "@/entities/price-index";
import { useLocale } from "@/shared/i18n";
import { amount, money } from "@/shared/lib/format-values";
import type { ContributionsViewProps } from "./ContributionsTable";

/** SKU с наибольшим вкладом на телефоне: карточка с ценами, весом и вкладом. */
export function ContributionsCards({ items, labels, withVolume }: ContributionsViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li
          key={`${item.sku.id}-${item.chain_id}-${item.region_id}`}
          className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-body-strong break-words">
                <SkuLink skuId={item.sku.id}>{item.sku.name}</SkuLink>
              </p>
              <p className="text-label text-text-secondary">
                <ChainName id={item.chain_id} labels={labels} /> · {labels.region(item.region_id)}
              </p>
            </div>
            <span
              className={cn(
                "text-body-strong tnum",
                PI_TONE_CLASS[deviationTone(item.contribution)],
              )}
            >
              {formatContribution(item.contribution, locale)}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-label">
            <dt className="text-text-secondary">{t("indexes.col_our")}</dt>
            <dd className="text-right tnum">{money(item.our_price, locale)}</dd>
            <dt className="text-text-secondary">{t("indexes.col_their")}</dt>
            <dd className="text-right tnum">{money(item.competitor_price, locale)}</dd>
            <dt className="text-text-secondary">{t("indexes.col_deviation")}</dt>
            <dd className={cn("text-right tnum", PI_TONE_CLASS[deviationTone(item.deviation)])}>
              {formatDeviation(item.deviation, locale)}
            </dd>
            <dt className="text-text-secondary">{t("indexes.col_weight")}</dt>
            <dd className="text-right tnum">{formatWeight(item.weight, locale)}</dd>
            {withVolume ? (
              <>
                <dt className="text-text-secondary">{t("indexes.col_volume")}</dt>
                <dd className="text-right tnum">{amount(item.sales_volume, locale)}</dd>
              </>
            ) : null}
          </dl>
        </li>
      ))}
    </ul>
  );
}
