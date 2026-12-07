import type { CollageQuery, PhotoCollage, PhotoFeedPage, PhotosQuery } from "./types-photos";

/** Фото (`Admin · Photos`, право `photos.view`). */
export interface PhotosApi {
  /** `GET /admin/photos`: лента с фильтрами, новые первыми. */
  listPhotos: (query: PhotosQuery) => Promise<PhotoFeedPage>;
  /** `GET /admin/photos/collage`: фото одного SKU по маркетам с мин/медианой/макс. */
  getPhotoCollage: (query: CollageQuery) => Promise<PhotoCollage>;
}
