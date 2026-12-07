import { use } from "react";
import type { CollectionApi } from "./collection-api";
import { CollectionApiContext } from "./collection-api-context";

/** API сбора из провайдера: слой UI не ходит в `fetch` напрямую, а в тестах подставляется фейк. */
export function useCollectionApi(): CollectionApi {
  const api = use(CollectionApiContext);
  if (!api) throw new Error("useCollectionApi must be used inside <CollectionApiProvider>");
  return api;
}
