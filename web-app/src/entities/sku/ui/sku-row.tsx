import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, Icon, StatusTag, appIcons, cn } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";
import { EMPTY_VALUE } from "@/shared/config/constants";
import { MetaParts } from "@/shared/ui/meta-parts";
import { usePriceFormatter } from "@/shared/i18n/use-locale";
import { canMarkActual, skuStatusView } from "../model/row-state";
import { packLabel } from "../model/pack-label";

/** Увеличиваем зону нажатия 36px-кнопки до 44px невидимой областью (±4px по вертикали). */
const HIT_AREA = "after:absolute after:inset-x-0 after:-inset-y-1";

export interface SkuRowProps {
  row: AppRow;
  /** Куда ведёт нажатие на строку (карточка SKU). */
  to: string;
  /** «✓ Актуально»: цена не изменилась. Без обработчика кнопка не показывается. */
  onMarkActual?: (rowId: string) => void;
}

/**
 * Строка списка SKU: название, мета (SAP · фасовка · прошлая цена), теги статуса,
 * справа — внесённая цена и «✓ Актуально». Высота ≥72px, вся левая часть — зона нажатия.
 */
export function SkuRow({ row, to, onMarkActual }: SkuRowProps) {
  const { t } = useTranslation();
  const formatPrice = usePriceFormatter();
  const view = skuStatusView(row.status);
  const { sku, previous } = row;
  const meta = [
    t("app.sku.sap", { code: sku.code }),
    sku.pack ? packLabel(sku.pack, (unit) => t(`app.pack_units.${unit}`)) : null,
    previous?.shelf_price != null
      ? `${t("sku.last_price")} ${formatPrice(previous.shelf_price)}`
      : null,
  ].filter((part) => part !== null);

  return (
    <div
      data-slot="sku-row"
      className="flex min-h-sku-row items-start gap-3 border-b border-border bg-surface-1 px-4"
    >
      <Link
        to={to}
        className="flex min-w-0 flex-1 flex-col gap-1 self-stretch py-3 focus-visible:focus-ring-inset"
      >
        <span className="text-item">{sku.name}</span>
        <span className="text-label text-text-secondary tnum">
          <MetaParts parts={meta} />
        </span>
        <span className="flex flex-wrap gap-2">
          <StatusTag status={view.tag}>{t(view.labelKey)}</StatusTag>
          {row.office_edited ? (
            <StatusTag status="office-edit">{t("status.edited_office")}</StatusTag>
          ) : null}
          {row.availability === "oos" ? (
            <StatusTag status="variant">{t("sku.oos")}</StatusTag>
          ) : null}
          {row.is_promo ? <StatusTag status="promo">{t("sku.promo")}</StatusTag> : null}
        </span>
      </Link>
      <div className="flex shrink-0 flex-col items-end gap-2 py-3 text-right">
        <span className={cn("text-item tnum", row.shelf_price === null && "text-text-tertiary")}>
          {row.shelf_price === null ? EMPTY_VALUE : formatPrice(row.shelf_price)}
        </span>
        {onMarkActual && canMarkActual(row) ? (
          <Button
            variant="secondary"
            size="sm"
            className={HIT_AREA}
            onClick={() => onMarkActual(row.id)}
          >
            <Icon icon={appIcons.check} size="sm" />
            {t("row_status.actual")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
