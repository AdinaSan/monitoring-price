import type { ComponentType } from "react";

/**
 * Загрузчики экранов: каждый экран — отдельный чанк (WA-6.02). В стартовый бандл входит только
 * «Мои задания»; сканер, камера, сжатие фото, календарь и форма карточки подгружаются при первом переходе.
 */
export const pageLoaders = {
  skuList: () => import("@/pages/sku-list").then((module) => module.SkuListPage),
  skuCard: () => import("@/pages/sku-card").then((module) => module.SkuCardPage),
  scanner: () => import("@/pages/scanner").then((module) => module.ScannerPage),
  lockLost: () => import("@/pages/lock-lost").then((module) => module.LockLostPage),
  photos: () => import("@/pages/photos").then((module) => module.PhotosPage),
  photoCamera: () => import("@/pages/photo-camera").then((module) => module.PhotoCameraPage),
  photoTag: () => import("@/pages/photo-tag").then((module) => module.PhotoTagPage),
  summary: () => import("@/pages/summary").then((module) => module.SummaryPage),
} as const satisfies Record<string, () => Promise<ComponentType>>;

/** Роут с отложенной загрузкой экрана (`lazy` React Router). */
export function lazyPage(load: () => Promise<ComponentType>) {
  return async () => ({ Component: await load() });
}
