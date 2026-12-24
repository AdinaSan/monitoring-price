import { appIcons, Button, IconButton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SkuSetTags } from "@/entities/catalog";
import type { SkuStorePrice } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { money, shortDate } from "@/shared/lib/format-values";
import { MetaParts } from "@/shared/ui";

interface SkuStorePriceRowProps {
  row: SkuStorePrice;
  readOnly: boolean;
  onEdit: () => void;
  onRemove: () => void;
}

/** SKU с ценой магазина (акция — с обычной ценой и сроком) или без цены — с кнопкой «Указать цену». */
export function SkuStorePriceRow({ row, readOnly, onEdit, onRemove }: SkuStorePriceRowProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const hasPrice = row.price !== null;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-card border border-border p-4">
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <p className="text-body-strong break-words">{row.sku_name}</p>
        <p className="text-label text-text-secondary tnum">{row.sku_code}</p>
        <SkuSetTags sets={row.sets} />
      </div>
      {hasPrice ? (
        <div className="flex flex-col gap-1">
          <p className="text-body-strong tnum">{money(row.price, locale)}</p>
          {row.is_promo ? (
            <p className="text-label text-text-secondary tnum">
              <MetaParts
                parts={[
                  t("sku_pricing.regular", { price: money(row.regular_price, locale) }),
                  row.promo_until === null
                    ? null
                    : t("sku_pricing.promo_until", { date: shortDate(row.promo_until, locale) }),
                ]}
              />
            </p>
          ) : null}
          <p className="text-label text-text-secondary">
            {t("sku_pricing.updated_at", { when: shortDate(row.updated_at, locale) })}
          </p>
        </div>
      ) : null}
      {readOnly ? null : hasPrice ? (
        <div className="flex gap-1">
          <IconButton
            icon={appIcons.edit}
            label={`${t("sku_pricing.edit_price")}: ${row.sku_name}`}
            onClick={onEdit}
          />
          <IconButton
            icon={appIcons.delete}
            label={`${t("locations.price_remove")}: ${row.sku_name}`}
            onClick={onRemove}
          />
        </div>
      ) : (
        <Button
          variant="secondary"
          aria-label={`${t("sku_pricing.set_price")}: ${row.sku_name}`}
          onClick={onEdit}
        >
          {t("sku_pricing.set_price")}
        </Button>
      )}
    </li>
  );
}
