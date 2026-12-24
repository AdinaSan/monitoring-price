import { useTranslation } from "react-i18next";
import { hasPermission, useSession } from "@/entities/session";
import { FilterBar, type FilterChip } from "@/shared/ui";
import type { PhotoFilterValues, PhotoView } from "../model/use-photo-filters";
import { usePhotoOptions } from "../model/use-photo-options";
import { PhotoSelect } from "./PhotoSelect";

interface PhotoFiltersProps {
  view: PhotoView;
  /** Сбор выбран явно или подставлен (в виде «Один товар» он обязателен). */
  waveId: string;
  values: PhotoFilterValues;
  regionId: string | undefined;
  onChange: (patch: Partial<PhotoFilterValues>) => void;
}

/** Фильтры, которые нужны реже: в панели «Фильтры», выбранные видны метками. */
const RARE_FILTERS = ["basket", "sku", "operator"] as const;

/**
 * Что показать на «Фото». «Все фото»: на виду сбор и маркет, корзина, товар и оператор (право
 * `operators.view`) — в «Фильтрах». «Один товар»: только сбор и товар, остальное на него не влияет.
 */
export function PhotoFilters({ view, waveId, values, regionId, onChange }: PhotoFiltersProps) {
  const { t } = useTranslation();
  const canSeeOperators = hasPermission(useSession(), "operators.view");
  const options = usePhotoOptions(waveId, regionId);
  /** Маркеты и товары берутся из сбора: пока он не выбран, списки закрыты и говорят почему. */
  const noWave = waveId === "";
  const selectWave = (wave: string) => onChange({ wave, store: "" });

  if (view === "sku") {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:max-w-1/2">
        <PhotoSelect
          title={t("photos_screen.filter_wave")}
          options={options.wave}
          value={waveId}
          onSelect={selectWave}
        />
        <PhotoSelect
          title={t("photos_screen.filter_sku")}
          placeholder={t("photos_screen.sku_pick_title")}
          options={options.sku}
          value={values.sku}
          blocked={noWave ? t("photos_screen.filter_sku_blocked") : null}
          onSelect={(sku) => onChange({ sku })}
        />
      </div>
    );
  }

  const chips: FilterChip[] = RARE_FILTERS.filter((key) => values[key] !== "").map((key) => ({
    id: key,
    label:
      options[key].find((option) => option.value === values[key])?.label ??
      t(`photos_screen.filter_${key}`),
    onRemove: () => onChange({ [key]: "" }),
  }));
  return (
    <FilterBar
      chips={chips}
      onReset={() => onChange({ basket: "", sku: "", operator: "" })}
      filters={
        <>
          <PhotoSelect
            title={t("photos_screen.filter_basket")}
            any={t("photos_screen.all_baskets")}
            options={options.basket}
            value={values.basket}
            onSelect={(basket) => onChange({ basket })}
          />
          <PhotoSelect
            title={t("photos_screen.filter_sku")}
            any={t("photos_screen.all_skus")}
            options={options.sku}
            value={values.sku}
            blocked={noWave ? t("photos_screen.filter_sku_blocked") : null}
            onSelect={(sku) => onChange({ sku })}
          />
          {canSeeOperators ? (
            <PhotoSelect
              title={t("photos_screen.filter_operator")}
              any={t("photos_screen.all_operators")}
              options={options.operator}
              value={values.operator}
              onSelect={(operator) => onChange({ operator })}
            />
          ) : null}
        </>
      }
    >
      <div className="grid gap-3 md:grid-cols-2 xl:max-w-2/3">
        <PhotoSelect
          title={t("photos_screen.filter_wave")}
          any={t("photos_screen.all_waves")}
          options={options.wave}
          value={waveId}
          onSelect={selectWave}
        />
        <PhotoSelect
          title={t("photos_screen.filter_store")}
          any={t("photos_screen.all_stores")}
          options={options.store}
          value={values.store}
          blocked={noWave ? t("photos_screen.filter_store_blocked") : null}
          onSelect={(store) => onChange({ store })}
        />
      </div>
    </FilterBar>
  );
}
