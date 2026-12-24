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
  ChainName,
  deviationTone,
  formatContribution,
  formatDeviation,
  formatWeight,
  PI_TONE_CLASS,
  type IndexLabels,
} from "@/entities/price-index";
import type { ContributionItem } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { amount, money } from "@/shared/lib/format-values";

export interface ContributionsViewProps {
  items: readonly ContributionItem[];
  labels: IndexLabels;
  /** Колонка объёма продаж — только с правом `purchase_price.view` (без права поля нет в ответе). */
  withVolume: boolean;
}

/** SKU с наибольшим вкладом в PI на широком экране. */
export function ContributionsTable({ items, labels, withVolume }: ContributionsViewProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("indexes.col_sku")}</TableHead>
            <TableHead>{t("indexes.col_chain")}</TableHead>
            {withVolume ? <TableHead numeric>{t("indexes.col_volume")}</TableHead> : null}
            <TableHead numeric>{t("indexes.col_our")}</TableHead>
            <TableHead numeric>{t("indexes.col_their")}</TableHead>
            <TableHead numeric>{t("indexes.col_deviation")}</TableHead>
            <TableHead numeric>{t("indexes.col_weight")}</TableHead>
            <TableHead numeric>{t("indexes.col_contribution")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={`${item.sku.id}-${item.chain_id}-${item.region_id}`}>
              <TableCell className="max-w-72">
                <span className="block text-body-strong break-words">
                  <SkuLink skuId={item.sku.id}>{item.sku.name}</SkuLink>
                </span>
                <span className="block text-label text-text-secondary tnum">{item.sku.code}</span>
              </TableCell>
              <TableCell>
                <span className="block">
                  <ChainName id={item.chain_id} labels={labels} />
                </span>
                <span className="block text-label text-text-secondary">
                  {labels.region(item.region_id)}
                </span>
              </TableCell>
              {withVolume ? (
                <TableCell numeric>{amount(item.sales_volume, locale)}</TableCell>
              ) : null}
              <TableCell numeric>{money(item.our_price, locale)}</TableCell>
              <TableCell numeric>{money(item.competitor_price, locale)}</TableCell>
              <TableCell numeric className={PI_TONE_CLASS[deviationTone(item.deviation)]}>
                {formatDeviation(item.deviation, locale)}
              </TableCell>
              <TableCell numeric>{formatWeight(item.weight, locale)}</TableCell>
              <TableCell
                numeric
                className={cn("font-bold", PI_TONE_CLASS[deviationTone(item.contribution)])}
              >
                {formatContribution(item.contribution, locale)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
