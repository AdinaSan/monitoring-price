import { formatDelta } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type {
  BasketComparisonSummary,
  BasketItemChanges,
  BasketItemSnapshot,
  NumberChange,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { amount, EMPTY_VALUE, money, percent, shortDate } from "@/shared/lib/format-values";

/** Данные сравнения: те же поля у сравнения версий и у сравнения файла с активной версией. */
export interface ComparisonData {
  summary: BasketComparisonSummary;
  added: BasketItemSnapshot[];
  removed: BasketItemSnapshot[];
  changed: { sku_id: string; sku_code: string; sku_name: string; changes: BasketItemChanges }[];
}

const NUMBER_FIELDS = ["our_price", "our_regular_price", "sales_volume", "purchase_price"] as const;
const MONEY_FIELDS: readonly string[] = ["our_price", "our_regular_price", "purchase_price"];
const LIST_LIMIT = 50;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-card bg-surface-2 p-3">
      <span className="text-label text-text-secondary">{label}</span>
      <span className="text-item tnum">{value}</span>
    </div>
  );
}

function Snapshots({ title, items }: { title: string; items: readonly BasketItemSnapshot[] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (items.length === 0) return null;
  return (
    <details className="rounded-card border border-border p-3">
      <summary className="min-h-tap cursor-pointer text-body-strong">
        {title} · {items.length}
      </summary>
      <ul className="mt-2 flex flex-col divide-y divide-border">
        {items.slice(0, LIST_LIMIT).map((item) => (
          <li key={item.sku_id} className="flex flex-wrap justify-between gap-2 py-2">
            <span className="min-w-0 text-body break-words">
              <span className="text-text-secondary tnum">{item.sku_code}</span> {item.sku_name}
            </span>
            <span className="text-label text-text-secondary tnum">
              {t("baskets.col_price")}: {money(item.our_price, locale)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ChangeLine({
  field,
  change,
}: {
  field: (typeof NUMBER_FIELDS)[number];
  change: NumberChange;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMoney = MONEY_FIELDS.includes(field);
  const show = (value: number | null) => (isMoney ? money(value, locale) : amount(value, locale));
  return (
    <li className="flex flex-wrap justify-between gap-2 text-label">
      <span className="text-text-secondary">{t(`xlsx_import.cmp_field_${field}`)}</span>
      <span className="tnum">
        {t("xlsx_import.cmp_before_after", {
          before: show(change.before),
          after: show(change.after),
          delta:
            change.delta_percent === null
              ? EMPTY_VALUE
              : formatDelta(change.delta_percent, locale, { unit: "percent" }),
        })}
      </span>
    </li>
  );
}

function Changed({ items }: { items: ComparisonData["changed"] }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  if (items.length === 0) return null;
  return (
    <details className="rounded-card border border-border p-3">
      <summary className="min-h-tap cursor-pointer text-body-strong">
        {t("xlsx_import.cmp_list_changed")} · {items.length}
      </summary>
      <ul className="mt-2 flex flex-col divide-y divide-border">
        {items.slice(0, LIST_LIMIT).map((item) => (
          <li key={item.sku_id} className="flex flex-col gap-1 py-2">
            <span className="text-body-strong break-words">
              <span className="text-text-secondary tnum">{item.sku_code}</span> {item.sku_name}
            </span>
            <ul className="flex flex-col gap-1">
              {NUMBER_FIELDS.map((field) => {
                const change = item.changes[field];
                return change ? <ChangeLine key={field} field={field} change={change} /> : null;
              })}
              {item.changes.our_promo_until ? (
                <li className="flex flex-wrap justify-between gap-2 text-label">
                  <span className="text-text-secondary">
                    {t("xlsx_import.cmp_field_our_promo_until")}
                  </span>
                  <span className="tnum">
                    {shortDate(item.changes.our_promo_until.before, locale)} →{" "}
                    {shortDate(item.changes.our_promo_until.after, locale)}
                  </span>
                </li>
              ) : null}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Сравнение двух составов: сводка (SKU до/после, добавлено/удалено/изменено, объём продаж) и списки «было → стало». */
export function ComparisonView({ comparison }: { comparison: ComparisonData }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { summary } = comparison;
  const nothing = summary.added === 0 && summary.removed === 0 && summary.changed === 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label={t("xlsx_import.cmp_items")}
          value={`${summary.items_before} → ${summary.items_after}`}
        />
        <Stat label={t("xlsx_import.cmp_added")} value={String(summary.added)} />
        <Stat label={t("xlsx_import.cmp_removed")} value={String(summary.removed)} />
        <Stat label={t("xlsx_import.cmp_changed")} value={String(summary.changed)} />
      </div>
      {summary.sales_volume_after !== undefined ? (
        <p className="text-body">
          <span className="text-body-strong">{t("xlsx_import.cmp_volume")}: </span>
          {t("xlsx_import.cmp_volume_line", {
            before: amount(summary.sales_volume_before, locale),
            after: amount(summary.sales_volume_after, locale),
            delta: percent(summary.sales_volume_delta_percent, locale),
          })}
        </p>
      ) : null}
      {nothing ? (
        <StatusTag status="unchecked" icon={false}>
          {t("xlsx_import.cmp_nothing")}
        </StatusTag>
      ) : null}
      <Snapshots title={t("xlsx_import.cmp_list_added")} items={comparison.added} />
      <Snapshots title={t("xlsx_import.cmp_list_removed")} items={comparison.removed} />
      <Changed items={comparison.changed} />
    </div>
  );
}
