import {
  cn,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SkuLink } from "@/entities/link";
import {
  deviationTone,
  formatDeviation,
  PI_TONE_CLASS,
  type IndexLabels,
} from "@/entities/price-index";
import type { MarketMedianItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { money } from "@/shared/lib/format-values";

export interface MedianViewProps {
  items: readonly MarketMedianItem[];
  labels: IndexLabels;
}

const rowKey = (item: MarketMedianItem) => `${item.sku.id}-${item.region_id}`;

/** Медиана рынка по SKU на широком экране: наша цена, медиана, мин., макс., отклонение и «найдено у N из M». */
export function MedianTable({ items, labels }: MedianViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("indexes.col_sku")}</TableHead>
            <TableHead>{t("indexes.col_region")}</TableHead>
            <TableHead numeric>{t("indexes.col_our")}</TableHead>
            <TableHead numeric>{t("indexes.col_median")}</TableHead>
            <TableHead numeric>{t("indexes.col_min")}</TableHead>
            <TableHead numeric>{t("indexes.col_max")}</TableHead>
            <TableHead numeric>{t("indexes.col_vs_median")}</TableHead>
            <TableHead numeric>{t("indexes.col_found_at")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={rowKey(item)}>
              <TableCell className="max-w-72">
                <span className="block text-body-strong break-words">
                  <SkuLink skuId={item.sku.id}>{item.sku.name}</SkuLink>
                </span>
                <span className="block text-label text-text-secondary tnum">{item.sku.code}</span>
              </TableCell>
              <TableCell>{labels.region(item.region_id)}</TableCell>
              <TableCell numeric>{money(item.our_price, locale)}</TableCell>
              <TableCell numeric className="font-bold">
                {money(item.median, locale)}
              </TableCell>
              <TableCell numeric>{money(item.min_price, locale)}</TableCell>
              <TableCell numeric>{money(item.max_price, locale)}</TableCell>
              <TableCell
                numeric
                className={PI_TONE_CLASS[deviationTone(item.deviation_from_median)]}
              >
                {formatDeviation(item.deviation_from_median, locale)}
              </TableCell>
              <TableCell numeric>
                {t("indexes.found_at", {
                  found: item.competitors_found,
                  total: item.competitors_total,
                })}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}

/** Медиана рынка на телефоне: карточка SKU. */
export function MedianCards({ items, labels }: MedianViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const line = (label: string, value: string, className?: string) => (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className={cn("text-right tnum", className)}>{value}</dd>
    </>
  );
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li
          key={rowKey(item)}
          className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4"
        >
          <div className="min-w-0">
            <p className="text-body-strong break-words">
              <SkuLink skuId={item.sku.id}>{item.sku.name}</SkuLink>
            </p>
            <p className="text-label text-text-secondary">
              {item.sku.code} · {labels.region(item.region_id)}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-label">
            {line(t("indexes.col_our"), money(item.our_price, locale))}
            {line(t("indexes.col_median"), money(item.median, locale), "font-bold")}
            {line(t("indexes.col_min"), money(item.min_price, locale))}
            {line(t("indexes.col_max"), money(item.max_price, locale))}
            {line(
              t("indexes.col_vs_median"),
              formatDeviation(item.deviation_from_median, locale),
              PI_TONE_CLASS[deviationTone(item.deviation_from_median)],
            )}
            {line(
              t("indexes.col_found_at"),
              t("indexes.found_at", {
                found: item.competitors_found,
                total: item.competitors_total,
              }),
            )}
          </dl>
        </li>
      ))}
    </ul>
  );
}
