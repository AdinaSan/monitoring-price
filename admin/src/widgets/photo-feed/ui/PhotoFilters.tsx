import { Card, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useId, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useOperatorList } from "@/entities/operator";
import { usePhotos } from "@/entities/photo";
import { useReviewStores, useReviewWaves } from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import {
  FILTER_ANY,
  SKU_OPTIONS_PAGE_SIZE,
  type PhotoFilterValues,
  type PhotoView,
} from "../model/use-photo-filters";

interface PhotoFiltersProps {
  view: PhotoView;
  /** Волна выбрана явно или подставлена (в виде «По SKU» волна обязательна). */
  waveId: string;
  values: PhotoFilterValues;
  regionId: string | undefined;
  onChange: (patch: Partial<PhotoFilterValues>) => void;
}

const OPERATORS_PAGE_SIZE = 100;

function Filter({
  label,
  options,
  value,
  onSelect,
  placeholder,
}: {
  label: string;
  options: readonly SelectOption[];
  value: string;
  onSelect: (value: string) => void;
  placeholder: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-label text-text-secondary">
        {label}
      </label>
      <ResponsiveSelect
        id={id}
        title={label}
        searchable
        placeholder={placeholder}
        options={options}
        value={value || FILTER_ANY}
        onValueChange={(next) => onSelect(next === FILTER_ANY ? "" : next)}
      />
    </div>
  );
}

/**
 * Фильтры «Фото»: волна, маркет, корзина, оператор (право `operators.view`) и SKU (только в виде «По SKU» или после выбора).
 * Опции — из волн и маркетов проверки; SKU — из фото выбранной волны (справочник SKU открыт только настройкам).
 */
export function PhotoFilters({ view, waveId, values, regionId, onChange }: PhotoFiltersProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canSeeOperators = hasPermission(useSession(), "operators.view");
  const waves = useReviewWaves();
  const stores = useReviewStores(waveId || null);
  const operators = useOperatorList({
    status: "invited,active",
    page_size: OPERATORS_PAGE_SIZE,
    ...(regionId ? { region_id: regionId } : {}),
  });
  const skuSource = usePhotos(
    {
      wave_id: waveId,
      page_size: SKU_OPTIONS_PAGE_SIZE,
      ...(regionId ? { region_id: regionId } : {}),
    },
    waveId !== "",
  );

  const waveItems = useMemo(() => waves.data?.items ?? [], [waves.data]);
  const waveLabels = collectionLabels(waveItems, locale);
  const waveOptions: SelectOption[] = [
    ...(view === "grid" ? [{ value: FILTER_ANY, label: t("photos_screen.all_waves") }] : []),
    ...waveItems.map((wave) => ({
      value: wave.id,
      label: waveLabels.get(wave.id) ?? "",
    })),
  ];
  const baskets = [...new Map(waveItems.map((wave) => [wave.basket.id, wave.basket])).values()];
  const basketOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("photos_screen.all_baskets") },
    ...baskets.map((basket) => ({ value: basket.id, label: basket.code })),
  ];
  const storeOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("photos_screen.all_stores") },
    ...(stores.data ?? [])
      .filter((item) => !regionId || item.region_id === regionId)
      .map((item) => ({
        value: item.store.id,
        label: `${item.store.chain_name} · ${item.store.name}`,
      })),
  ];
  const skus = [
    ...new Map(
      (skuSource.data?.items ?? []).flatMap((photo) =>
        photo.rows.map((row) => [row.sku.id, row.sku]),
      ),
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const skuOptions: SelectOption[] = [
    {
      value: FILTER_ANY,
      label: t(view === "grid" ? "photos_screen.all_skus" : "photos_screen.sku_pick_title"),
    },
    ...skus.map((sku) => ({ value: sku.id, label: sku.name })),
  ];
  const operatorOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("photos_screen.all_operators") },
    ...(operators.data?.items ?? []).map((operator) => ({
      value: operator.id,
      label: operator.full_name,
    })),
  ];

  return (
    <Card
      role="group"
      aria-label={t("photos_screen.filters_label")}
      className="grid gap-x-4 gap-y-3 p-4 sm:grid-cols-2 md:p-4 xl:grid-cols-5"
    >
      <Filter
        label={t("photos_screen.filter_wave")}
        placeholder={t("photos_screen.all_waves")}
        options={waveOptions}
        value={waveId}
        onSelect={(wave) => onChange({ wave, store: "" })}
      />
      <Filter
        label={t("photos_screen.filter_store")}
        placeholder={t("photos_screen.all_stores")}
        options={storeOptions}
        value={values.store}
        onSelect={(store) => onChange({ store })}
      />
      <Filter
        label={t("photos_screen.filter_basket")}
        placeholder={t("photos_screen.all_baskets")}
        options={basketOptions}
        value={values.basket}
        onSelect={(basket) => onChange({ basket })}
      />
      <Filter
        label={t("photos_screen.filter_sku")}
        placeholder={t("photos_screen.all_skus")}
        options={skuOptions}
        value={values.sku}
        onSelect={(sku) => onChange({ sku })}
      />
      {canSeeOperators ? (
        <Filter
          label={t("photos_screen.filter_operator")}
          placeholder={t("photos_screen.all_operators")}
          options={operatorOptions}
          value={values.operator}
          onSelect={(operator) => onChange({ operator })}
        />
      ) : null}
    </Card>
  );
}
