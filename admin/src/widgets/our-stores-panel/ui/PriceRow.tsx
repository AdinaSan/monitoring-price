import { appIcons, Field, IconButton, Input, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OurStorePrice } from "@/shared/api";
import type { PriceEdit, PriceRowErrors } from "../model/price-edits";

interface PriceRowProps {
  row: OurStorePrice;
  edit: PriceEdit;
  dirty: boolean;
  errors: PriceRowErrors | undefined;
  canManage: boolean;
  onChange: (patch: Partial<PriceEdit>) => void;
  onRemove: () => void;
}

/** Позиция корзины с двумя полями: цена полки и регулярная цена, сум. Изменённая строка помечена. */
export function PriceRow({
  row,
  edit,
  dirty,
  errors,
  canManage,
  onChange,
  onRemove,
}: PriceRowProps) {
  const { t } = useTranslation();
  return (
    <li className="grid gap-3 rounded-card border border-border p-4 md:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] md:items-start">
      <div className="min-w-0">
        <p className="text-body-strong break-words">{row.sku_name}</p>
        <p className="text-label text-text-secondary">
          {row.sku_code} · {row.basket_name}
        </p>
        {dirty ? (
          <StatusTag status="office-edit" icon={false}>
            {t("locations.price_changed")}
          </StatusTag>
        ) : null}
      </div>
      <Field label={t("locations.f_price")} suffix={t("locations.currency")} error={errors?.price}>
        <Input
          inputMode="numeric"
          autoComplete="off"
          disabled={!canManage}
          value={edit.price}
          onChange={(event) => onChange({ price: event.target.value })}
        />
      </Field>
      <Field
        label={t("locations.f_regular_price")}
        suffix={t("locations.currency")}
        error={errors?.regular}
      >
        <Input
          inputMode="numeric"
          autoComplete="off"
          disabled={!canManage}
          value={edit.regular}
          onChange={(event) => onChange({ regular: event.target.value })}
        />
      </Field>
      {canManage ? (
        <IconButton
          icon={appIcons.delete}
          label={`${t("locations.price_remove")}: ${row.sku_name}`}
          onClick={onRemove}
        />
      ) : null}
    </li>
  );
}
