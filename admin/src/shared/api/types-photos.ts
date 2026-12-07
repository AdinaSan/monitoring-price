import type { components, operations } from "@pm/api-client";

type Schemas = components["schemas"];

/** «Фото» (`Admin · Photos`, право `photos.view`): типы — из сгенерированной схемы. */
export type PhotoFeedPage = Schemas["PhotoFeedPage"];
export type PhotoFeedItem = Schemas["PhotoFeedItem"];
export type PhotoRow = Schemas["PhotoRow"];
export type PhotoCollage = Schemas["PhotoCollage"];
export type CollageStore = Schemas["CollageStore"];
export type CollagePhoto = Schemas["CollagePhoto"];

/** Фильтры и страница ленты (`GET /admin/photos`). */
export type PhotosQuery = NonNullable<operations["photoFeedFeed"]["parameters"]["query"]>;
/** Коллаж одного SKU (`GET /admin/photos/collage`): `sku_id` и `wave_id` обязательны. */
export type CollageQuery = operations["photoFeedCollage"]["parameters"]["query"];
