import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useOperatorList } from "@/entities/operator";
import { usePhotos } from "@/entities/photo";
import { useReviewStores, useReviewWaves } from "@/entities/review";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { SKU_OPTIONS_PAGE_SIZE } from "./use-photo-filters";

const OPERATORS_PAGE_SIZE = 100;

interface PhotoOption {
  value: string;
  label: string;
}

export interface PhotoOptions {
  wave: PhotoOption[];
  store: PhotoOption[];
  basket: PhotoOption[];
  sku: PhotoOption[];
  operator: PhotoOption[];
}

/**
 * Что можно выбрать в «Фото», без пункта «Все». Маркеты и товары — из выбранного сбора: справочник SKU открыт
 * только настройкам, поэтому без сбора эти списки пусты.
 */
export function usePhotoOptions(waveId: string, regionId: string | undefined): PhotoOptions {
  const { i18n } = useTranslation();
  const { locale } = useLocale();
  const region = regionId ? { region_id: regionId } : {};
  const waves = useReviewWaves();
  const stores = useReviewStores(waveId || null);
  const operators = useOperatorList({
    status: "invited,active",
    page_size: OPERATORS_PAGE_SIZE,
    ...region,
  });
  const photos = usePhotos(
    { wave_id: waveId, page_size: SKU_OPTIONS_PAGE_SIZE, ...region },
    waveId !== "",
  );

  const waveItems = useMemo(() => waves.data?.items ?? [], [waves.data]);
  const waveLabels = collectionLabels(waveItems, locale);
  const baskets = new Map(waveItems.map((wave) => [wave.basket.id, wave.basket.code]));
  const skus = new Map(
    (photos.data?.items ?? []).flatMap((photo) =>
      photo.rows.map((row) => [row.sku.id, row.sku.name]),
    ),
  );
  return {
    wave: waveItems.map((wave) => ({ value: wave.id, label: waveLabels.get(wave.id) ?? "" })),
    store: (stores.data ?? [])
      .filter((item) => !regionId || item.region_id === regionId)
      .map((item) => ({
        value: item.store.id,
        label: `${item.store.chain_name} · ${item.store.name}`,
      })),
    basket: [...baskets].map(([value, label]) => ({ value, label })),
    sku: [...skus]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, i18n.language)),
    operator: (operators.data?.items ?? []).map((operator) => ({
      value: operator.id,
      label: operator.full_name,
    })),
  };
}
