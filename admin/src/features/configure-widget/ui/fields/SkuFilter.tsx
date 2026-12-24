import { Button } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FilterFieldProps } from "./LookupFilters";
import { SkuSearch } from "./SkuSearch";

interface SkuFilterProps extends FilterFieldProps {
  /** Название выбранного SKU, если уже известно (из данных виджета). */
  skuName?: string;
  /** Обязательный фильтр не задан — показать подсказку как ошибку. */
  invalid?: boolean;
}

/** SKU виджета: выбранный товар и «Выбрать / Сменить SKU» — поиск по составу корзины. */
export function SkuFilter({ value, onChange, skuName, invalid }: SkuFilterProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string | null>(null);
  const [searching, setSearching] = useState(value.sku_id === undefined);
  const name = picked ?? skuName ?? (value.sku_id ? t("widgets.sku.chosen") : null);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-text-secondary">
        {t("widgets.filter.sku_id")}
        <span aria-hidden="true"> *</span>
      </span>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-field bg-surface-2 px-4 py-2">
        <span className="min-w-0 text-item break-words">{name ?? "—"}</span>
        <Button
          variant="link"
          onClick={() => setSearching((open) => !open)}
          aria-expanded={searching}
        >
          {value.sku_id ? t("widgets.sku.change") : t("widgets.sku.pick")}
        </Button>
      </div>
      {invalid && value.sku_id === undefined ? (
        <span className="text-label text-brand-red">{t("widgets.sku.required")}</span>
      ) : null}
      <span className="text-label text-text-secondary">{t("widgets.hint.sku_id")}</span>
      {searching ? (
        <SkuSearch
          basketId={value.basket_id}
          onPick={(sku) => {
            setPicked(sku.name);
            setSearching(false);
            onChange({ ...value, sku_id: sku.id });
          }}
        />
      ) : null}
    </div>
  );
}
