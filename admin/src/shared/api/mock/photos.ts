import type { AdminApi } from "../admin-api";
import type { CollagePhoto, CollageStore, PhotoCollage, PhotoFeedItem } from "../types";
import type { MockContext } from "./context";
import { notFoundError } from "./errors";
import { paginate } from "./common";
import { byStore, requireAccess, visibleTasks } from "./monitoring-scope";
import type { MockPhoto, MockTask, MockWave, MonitoringWorld } from "./monitoring-types";
import { photoDataUri } from "./photo-art";

type PhotoHandlers = Pick<AdminApi, "listPhotos" | "getPhotoCollage">;

const FEED_PAGE_SIZE = 24;
const MEDIAN_MIN_PRICES = 3;
const PERCENT = 100;
const TENTHS = 10;

const METRICS = {
  min_price: { ru: "Минимальная цена", uz: "Eng past narx", en: "Minimum price" },
  market_median: { ru: "Медиана рынка", uz: "Bozor medianasi", en: "Market median" },
  max_price: { ru: "Максимальная цена", uz: "Eng yuqori narx", en: "Maximum price" },
} as const;

function metric(code: keyof typeof METRICS, value: number | null) {
  return { code, name: METRICS[code], format: "sum" as const, decimals: 0, version: 1, value };
}

function median(values: readonly number[]): number | null {
  if (values.length < MEDIAN_MIN_PRICES) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const center = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? center : Math.round((center + (sorted[middle - 1] ?? 0)) / 2);
}

function waveOf(world: MonitoringWorld, task: MockTask): MockWave {
  const wave = world.waves.find((item) => item.id === task.waveId);
  if (!wave) throw new Error("Задание без волны");
  return wave;
}

function feedItem(world: MonitoringWorld, task: MockTask, photo: MockPhoto): PhotoFeedItem {
  const wave = waveOf(world, task);
  const uri = photoDataUri(photo.look, photo.price);
  return {
    id: photo.id,
    url: uri,
    thumb_url: uri,
    taken_at: photo.takenAt,
    uploaded_at: photo.uploadedAt,
    operator: photo.operator,
    task_id: task.id,
    region_id: task.regionId,
    store: task.store,
    basket: wave.basket,
    wave: { id: wave.id, iso_year: wave.isoYear, number: wave.number },
    rows: task.rows
      .filter((row) => photo.rowIds.includes(row.id))
      .map((row) => ({
        row_id: row.id,
        sku: { id: row.skuId, code: row.skuCode, name: row.skuName },
        status: row.status,
        shelf_price: row.shelfPrice,
        regular_price: row.regularPrice,
        is_promo: row.isPromo,
      })),
  };
}

function collagePhoto(photo: MockPhoto): CollagePhoto {
  const uri = photoDataUri(photo.look, photo.price);
  return {
    id: photo.id,
    url: uri,
    thumb_url: uri,
    taken_at: photo.takenAt,
    uploaded_at: photo.uploadedAt,
    operator: photo.operator,
  };
}

/**
 * Фото (`/admin/photos…`, право `photos.view`): лента с фильтрами (волна, регион, маркет, корзина, SKU, оператор)
 * и коллаж одного SKU по маркетам с мин./медианой/макс. и отклонением от медианы. Регион вне зоны — 403.
 */
export function createPhotoHandlers(ctx: MockContext, world: MonitoringWorld): PhotoHandlers {
  return {
    listPhotos: async (query) => {
      await ctx.pause();
      const user = requireAccess(ctx, "photos.view");
      const tasks = visibleTasks(world, user, query.region_id).filter((task) => {
        const wave = waveOf(world, task);
        return (
          (query.wave_id === undefined || task.waveId === query.wave_id) &&
          (query.store_id === undefined || task.store.id === query.store_id) &&
          (query.basket_id === undefined || wave.basket.id === query.basket_id)
        );
      });
      const items = tasks
        .flatMap((task) =>
          task.photos
            .filter(
              (photo) =>
                (query.operator_id === undefined || photo.operator.id === query.operator_id) &&
                (query.sku_id === undefined ||
                  task.rows.some(
                    (row) => photo.rowIds.includes(row.id) && row.skuId === query.sku_id,
                  )),
            )
            .map((photo) => feedItem(world, task, photo)),
        )
        .sort((a, b) => (b.taken_at ?? b.uploaded_at).localeCompare(a.taken_at ?? a.uploaded_at));
      return paginate(items, query.page ?? 1, query.page_size ?? FEED_PAGE_SIZE);
    },
    getPhotoCollage: async (query) => {
      await ctx.pause();
      const user = requireAccess(ctx, "photos.view");
      const wave = world.waves.find((item) => item.id === query.wave_id);
      const tasks = visibleTasks(world, user, query.region_id)
        .filter((task) => task.waveId === query.wave_id)
        .sort(byStore);
      const sample = tasks.flatMap((task) => task.rows).find((row) => row.skuId === query.sku_id);
      if (!wave || !sample) throw notFoundError();
      const prices = tasks.flatMap((task) =>
        task.rows.flatMap((row) =>
          row.skuId === query.sku_id && row.shelfPrice !== null ? [row.shelfPrice] : [],
        ),
      );
      const middle = median(prices);
      const stores = tasks.flatMap((task): CollageStore[] => {
        const row = task.rows.find((item) => item.skuId === query.sku_id);
        const photos = task.photos.filter((photo) => row && photo.rowIds.includes(row.id));
        if (!row || photos.length === 0) return [];
        const price = row.shelfPrice;
        return [
          {
            store: task.store,
            region_id: task.regionId,
            task_id: task.id,
            row: {
              row_id: row.id,
              status: row.status,
              shelf_price: price,
              regular_price: row.regularPrice,
              is_promo: row.isPromo,
              competitor_price: price,
              deviation_from_median_percent:
                price !== null && middle !== null
                  ? Math.round(((price - middle) / middle) * PERCENT * TENTHS) / TENTHS
                  : null,
            },
            photos: [...photos]
              .sort((a, b) => b.takenAt.localeCompare(a.takenAt))
              .map(collagePhoto),
          },
        ];
      });
      const photoCount = stores.reduce((sum, item) => sum + item.photos.length, 0);
      const result: PhotoCollage = {
        sku: { id: sample.skuId, code: sample.skuCode, name: sample.skuName },
        wave: {
          id: wave.id,
          basket: wave.basket,
          starts_at: new Date(wave.startsAt).toISOString(),
          ends_at: new Date(wave.endsAt).toISOString(),
          status: wave.status,
          iso_year: wave.isoYear,
          number: wave.number,
        },
        photos: photoCount,
        stores: stores.length,
        regions: new Set(stores.map((item) => item.region_id)).size,
        min_price: metric("min_price", prices.length > 0 ? Math.min(...prices) : null),
        median_price: metric("market_median", middle),
        max_price: metric("max_price", prices.length > 0 ? Math.max(...prices) : null),
        items: stores,
      };
      return result;
    },
  };
}
