import type { ReactNode } from "react";
import type { CollectionApi } from "./collection-api";
import { CollectionApiContext } from "./collection-api-context";

export interface CollectionApiProviderProps {
  api: CollectionApi;
  children: ReactNode;
}

export function CollectionApiProvider({ api, children }: CollectionApiProviderProps) {
  return <CollectionApiContext value={api}>{children}</CollectionApiContext>;
}
