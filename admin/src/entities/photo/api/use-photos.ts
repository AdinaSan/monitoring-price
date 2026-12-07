import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminApi, type CollageQuery, type PhotosQuery } from "@/shared/api";

export const photoKeys = {
  all: ["photos"] as const,
  feed: (query: PhotosQuery) => ["photos", "feed", query] as const,
  collage: (query: CollageQuery) => ["photos", "collage", query] as const,
};

/** Лента фото с фильтрами и страницей (`GET /admin/photos`, право `photos.view`). */
export function usePhotos(query: PhotosQuery, enabled = true) {
  return useQuery({
    queryKey: photoKeys.feed(query),
    queryFn: () => adminApi.listPhotos(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Коллаж SKU в волне (`GET /admin/photos/collage`); пока SKU или волна не выбраны — запроса нет. */
export function usePhotoCollage(query: CollageQuery | null) {
  return useQuery({
    queryKey: photoKeys.collage(query ?? { sku_id: "", wave_id: "" }),
    queryFn: () => {
      if (!query) throw new Error("Коллаж без SKU и волны не запрашивается");
      return adminApi.getPhotoCollage(query);
    },
    enabled: query !== null,
  });
}
