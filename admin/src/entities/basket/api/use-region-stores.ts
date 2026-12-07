import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type BasketRegionStore, type RegionPricesResult } from "@/shared/api";
import { basketKeys } from "./basket-keys";

/** Опорные магазины Korzinka корзины по регионам (где задан). */
export function useBasketRegionStores(id: string) {
  return useQuery({
    queryKey: basketKeys.regionStores(id),
    queryFn: () => adminApi.listBasketRegionStores(id),
  });
}

export function useSetRegionStore(id: string) {
  const client = useQueryClient();
  return useMutation<BasketRegionStore[], Error, { regionId: string; ourStoreId: string }>({
    mutationFn: ({ regionId, ourStoreId }) =>
      adminApi.setBasketRegionStore(id, regionId, ourStoreId),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

export function useRemoveRegionStore(id: string) {
  const client = useQueryClient();
  return useMutation<BasketRegionStore[], Error, string>({
    mutationFn: (regionId) => adminApi.removeBasketRegionStore(id, regionId),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

interface RegionPricesUpload {
  versionId: string;
  ourStoreId: string;
  file: File;
}

/** Цены магазина Korzinka файлом региона: записываются в версию корзины сразу, без предпросмотра. */
export function useImportRegionPrices(basketId: string) {
  const client = useQueryClient();
  return useMutation<RegionPricesResult, Error, RegionPricesUpload>({
    mutationFn: ({ versionId, ourStoreId, file }) =>
      adminApi.importRegionPrices(basketId, versionId, file, ourStoreId),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}
