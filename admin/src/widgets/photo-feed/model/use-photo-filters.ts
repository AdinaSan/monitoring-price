import { useSearchParams } from "react-router";
import { useRegion } from "@/entities/region";
import type { PhotosQuery } from "@/shared/api";

/** Значение выбора «Все» в фильтрах. */
export const FILTER_ANY = "any";
export const PHOTOS_PAGE_SIZE = 24;
/** Сколько фото запрашиваем, чтобы собрать список SKU для фильтра (максимум страницы API). */
export const SKU_OPTIONS_PAGE_SIZE = 100;

export const PHOTO_VIEWS = ["grid", "sku"] as const;
export type PhotoView = (typeof PHOTO_VIEWS)[number];

export interface PhotoFilterValues {
  /** Пустая строка — «Все». */
  wave: string;
  store: string;
  basket: string;
  sku: string;
  operator: string;
}

const FILTER_KEYS = ["wave", "store", "basket", "sku", "operator"] as const;
const PAGE_PARAM = "page";
const VIEW_PARAM = "view";

/**
 * Вид, фильтры и страница ленты фото живут в адресе страницы (`?view=sku&wave=…&sku=…`): ссылкой можно
 * поделиться, «назад» возвращает к фильтрам. Регион берётся из шапки.
 */
export function usePhotoFilters() {
  const { regionId } = useRegion();
  const [params, setParams] = useSearchParams();
  const view: PhotoView = params.get(VIEW_PARAM) === "sku" ? "sku" : "grid";
  const page = Math.max(Number(params.get(PAGE_PARAM)) || 1, 1);
  const values: PhotoFilterValues = {
    wave: params.get("wave") ?? "",
    store: params.get("store") ?? "",
    basket: params.get("basket") ?? "",
    sku: params.get("sku") ?? "",
    operator: params.get("operator") ?? "",
  };

  const write = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };

  const query: PhotosQuery = {
    page,
    page_size: PHOTOS_PAGE_SIZE,
    ...(values.wave ? { wave_id: values.wave } : {}),
    ...(values.store ? { store_id: values.store } : {}),
    ...(values.basket ? { basket_id: values.basket } : {}),
    ...(values.sku ? { sku_id: values.sku } : {}),
    ...(values.operator ? { operator_id: values.operator } : {}),
    ...(regionId ? { region_id: regionId } : {}),
  };

  return {
    view,
    values,
    page,
    query,
    regionId,
    setView: (next: PhotoView) => write({ [VIEW_PARAM]: next === "grid" ? "" : next }),
    update: (patch: Partial<PhotoFilterValues>) => write({ ...patch, [PAGE_PARAM]: "" }),
    setPage: (next: number) => write({ [PAGE_PARAM]: next === 1 ? "" : String(next) }),
    reset: () =>
      write({ ...Object.fromEntries(FILTER_KEYS.map((key) => [key, ""])), [PAGE_PARAM]: "" }),
    isFiltered: FILTER_KEYS.some((key) => values[key] !== "") || Boolean(regionId),
  };
}
