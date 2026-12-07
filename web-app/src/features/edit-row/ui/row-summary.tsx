import { useTranslation } from "react-i18next";
import { Icon, StatusTag, appIcons } from "@pm/ui";
import { skuStatusView } from "@/entities/sku";
import type { AppRow } from "@/shared/api/contracts/collection";
import { MetaParts } from "@/shared/ui/meta-parts";
import { useDateFormatter, usePriceFormatter } from "@/shared/i18n/use-locale";
import { packLabel } from "@/entities/sku/model/pack-label";

export interface RowSummaryProps {
  row: AppRow;
  /** В форме есть ошибки ввода: вместо статуса строки показываем тег «Ошибка ввода» (макет CardError). */
  hasInputError: boolean;
}

/** Название SKU, мета-строка (SAP · фасовка · прошлая цена · дата), «Что искать» и теги статуса. */
export function RowSummary({ row, hasInputError }: RowSummaryProps) {
  const { t } = useTranslation();
  const formatPrice = usePriceFormatter();
  const formatDate = useDateFormatter();
  const { sku, previous } = row;
  const view = skuStatusView(row.status);
  const meta = [
    t("app.sku.sap", { code: sku.code }),
    sku.pack ? packLabel(sku.pack, (unit) => t(`app.pack_units.${unit}`)) : null,
    previous?.shelf_price != null
      ? `${t("sku.last_price")} ${formatPrice(previous.shelf_price)}`
      : null,
    previous ? formatDate(previous.collected_at) : null,
  ].filter((part) => part !== null);

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-app-title">{sku.name}</h1>
      <p className="text-label text-text-secondary tnum">
        <MetaParts parts={meta} />
      </p>
      {sku.spec ? (
        <p className="flex gap-2 rounded-tag bg-surface-2 px-3 py-2 text-body">
          <Icon icon={appIcons.search} size="sm" className="mt-0.5 shrink-0" />
          <span>
            <b>{t("app.card.look_for")}:</b> {sku.spec}
          </span>
        </p>
      ) : null}
      <span className="flex flex-wrap gap-2">
        {hasInputError ? (
          <StatusTag status="error">{t("app.card.input_error")}</StatusTag>
        ) : (
          <StatusTag status={view.tag}>{t(view.labelKey)}</StatusTag>
        )}
        {row.office_edited ? (
          <StatusTag status="office-edit">{t("status.edited_office")}</StatusTag>
        ) : null}
        {row.availability === "oos" ? <StatusTag status="variant">{t("sku.oos")}</StatusTag> : null}
        {row.is_promo ? <StatusTag status="promo">{t("sku.promo")}</StatusTag> : null}
      </span>
    </div>
  );
}
