import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type SaveSkuStorePriceRequest,
  type SkuStorePrice,
  type SkuStorePricesQuery,
} from "@/shared/api";

const skuPricingKeys = {
  all: ["sku-pricing"] as const,
  status: ["sku-pricing", "status"] as const,
  prices: (ourStoreId: string, query: SkuStorePricesQuery) =>
    ["sku-pricing", "prices", ourStoreId, query] as const,
  sales: (skuId: string) => ["sku-pricing", "sales", skuId] as const,
};

/** Когда обновлялись цены и продажи и скольким SKU из наборов их не хватает. */
export function useSkuPricingStatus() {
  return useQuery({
    queryKey: skuPricingKeys.status,
    queryFn: () => adminApi.getSkuPricingStatus(),
  });
}

/** Цены нашего магазина для всех корзин (или SKU без цены). */
export function useSkuStorePrices(ourStoreId: string, query: SkuStorePricesQuery) {
  return useQuery({
    queryKey: skuPricingKeys.prices(ourStoreId, query),
    queryFn: () => adminApi.listSkuStorePrices(ourStoreId, query),
    placeholderData: keepPreviousData,
  });
}

/** Продажи и закуп одного SKU — для карточки справочника. */
export function useSkuSales(skuId: string) {
  return useQuery({
    queryKey: skuPricingKeys.sales(skuId),
    queryFn: () => adminApi.getSkuSales(skuId),
  });
}

/** Цена меняет и счётчики «без цены» в наборах справочника. */
function useInvalidate() {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: skuPricingKeys.all }),
      client.invalidateQueries({ queryKey: ["catalog", "sets"] }),
    ]);
  };
}

export function useSaveSkuStorePrice(ourStoreId: string) {
  const invalidate = useInvalidate();
  return useMutation<SkuStorePrice, Error, { skuId: string; body: SaveSkuStorePriceRequest }>({
    mutationFn: ({ skuId, body }) => adminApi.saveSkuStorePrice(ourStoreId, skuId, body),
    onSuccess: invalidate,
  });
}

export function useRemoveSkuStorePrice(ourStoreId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (skuId: string) => adminApi.removeSkuStorePrice(ourStoreId, skuId),
    onSuccess: invalidate,
  });
}
