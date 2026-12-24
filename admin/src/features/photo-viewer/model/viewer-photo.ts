import type { PhotoCollage, PhotoFeedItem, PhotoRow, ReviewRow, ReviewStore } from "@/shared/api";

/** Фото в просмотрщике: один вид для ленты, коллажа и строки «Проверки» (оригинал, кто, где, какие строки). */
export interface ViewerPhoto {
  id: string;
  /** Оригинал по подписанной ссылке. */
  url: string;
  /** Когда снято (или загружено); «Проверка» времени не знает — `null`. */
  shotAt: string | null;
  operator: { id: string; full_name: string } | null;
  storeName: string;
  /** Этот маркет в «Проверке»; `null` — просмотр открыт из самой «Проверки». */
  market: { waveId: string; taskId: string } | null;
  basket: { id: string; code: string } | null;
  rows: readonly PhotoRow[];
}

export function fromFeedItem(item: PhotoFeedItem): ViewerPhoto {
  return {
    id: item.id,
    url: item.url,
    shotAt: item.taken_at ?? item.uploaded_at,
    operator: item.operator,
    storeName: `${item.store.chain_name} · ${item.store.name}`,
    market: { waveId: item.wave.id, taskId: item.task_id },
    basket: item.basket,
    rows: item.rows,
  };
}

/** Фото коллажа по порядку маркетов; строка — одна (строка SKU маркета). */
export function fromCollage(collage: PhotoCollage): ViewerPhoto[] {
  return collage.items.flatMap((entry) =>
    entry.photos.map((photo): ViewerPhoto => ({
      id: photo.id,
      url: photo.url,
      shotAt: photo.taken_at ?? photo.uploaded_at,
      operator: photo.operator,
      storeName: `${entry.store.chain_name} · ${entry.store.name}`,
      market: { waveId: collage.wave.id, taskId: entry.task_id },
      basket: collage.wave.basket,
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

/** Фото одной строки «Проверки»: кто собирал и какой маркет — из открытого маркета. */
export function fromReviewRow(row: ReviewRow, store: ReviewStore): ViewerPhoto[] {
  return row.photos.map((photo) => ({
    id: photo.id,
    url: photo.url,
    shotAt: null,
    operator: store.operator,
    storeName: `${store.store.chain_name} · ${store.store.name}`,
    market: null,
    basket: null,
    rows: [
      {
        row_id: row.id,
        sku: { id: row.sku.id, code: row.sku.code, name: row.sku.name },
        status: row.status,
        shelf_price: row.shelf_price,
        regular_price: row.regular_price,
        is_promo: row.is_promo,
      },
    ],
  }));
}
