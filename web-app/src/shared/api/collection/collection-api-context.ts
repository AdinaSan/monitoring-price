import { createContext } from "react";
import type { CollectionApi } from "./collection-api";

/** Контекст API сбора; провайдер — `CollectionApiProvider`, чтение — `useCollectionApi`. */
export const CollectionApiContext = createContext<CollectionApi | null>(null);
