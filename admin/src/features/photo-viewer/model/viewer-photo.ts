import type { PhotoCollage, PhotoFeedItem, PhotoRow } from "@/shared/api";

/** Фото в просмотрщике: один вид для ленты и коллажа (оригинал, кто, где, какие строки). */
export interface ViewerPhoto {
  id: string;
  /** Оригинал по подписанной ссылке. */
  url: string;
  takenAt: string | null;
  uploadedAt: string;
  operatorName: string;
  storeName: string;
  basketCode: string | null;
  rows: readonly PhotoRow[];
}

export function fromFeedItem(item: PhotoFeedItem): ViewerPhoto {
  return {
    id: item.id,
    url: item.url,
    takenAt: item.taken_at,
    uploadedAt: item.uploaded_at,
    operatorName: item.operator.full_name,
    storeName: `${item.store.chain_name} · ${item.store.name}`,
    basketCode: item.basket.code,
    rows: item.rows,
  };
}

/** Фото коллажа по порядку маркетов; строка — одна (строка SKU маркета). */
export function fromCollage(collage: PhotoCollage): ViewerPhoto[] {
  return collage.items.flatMap((entry) =>
    entry.photos.map((photo): ViewerPhoto => ({
      id: photo.id,
      url: photo.url,
      takenAt: photo.taken_at,
      uploadedAt: photo.uploaded_at,
      operatorName: photo.operator.full_name,
      storeName: `${entry.store.chain_name} · ${entry.store.name}`,
      basketCode: collage.wave.basket.code,
      rows: [
        {
          row_id: entry.row.row_id,
          sku: collage.sku,
          status: entry.row.status,
          shelf_price: entry.row.shelf_price,
          regular_price: entry.row.regular_price,
          is_promo: entry.row.is_promo,
        },
      ],
    })),
  );
}
