import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type Basket,
  type BasketCompositionRequest,
  type BasketCompositionState,
  type SetupBasketRequest,
  type SkuCodesFileResult,
} from "@/shared/api";
import { basketKeys } from "./basket-keys";

/** Создать корзину из мастера (`POST /admin/baskets/setup`). */
export function useSetupBasket() {
  const client = useQueryClient();
  return useMutation<Basket, Error, SetupBasketRequest>({
    mutationFn: (body) => adminApi.setupBasket(body),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

/** Что войдёт в корзину с таким источником состава; `null` — считать нечего. */
export function useCompositionPreview(source: BasketCompositionRequest | null) {
  return useQuery({
    queryKey: basketKeys.compositionPreview(source ?? {}),
    queryFn: () =>
      source === null
        ? Promise.resolve({ skus: 0, without_price: 0, without_sales: 0 })
        : adminApi.previewComposition(source),
    enabled: source !== null,
    placeholderData: keepPreviousData,
  });
}

/** Источник состава корзины и что изменится в следующем сборе. */
export function useBasketComposition(id: string, enabled = true) {
  return useQuery({
    queryKey: basketKeys.composition(id),
    queryFn: () => adminApi.getBasketComposition(id),
    enabled,
  });
}

/** Сменить источник состава или собрать версию сейчас (без `source`). */
export function useChangeComposition(id: string) {
  const client = useQueryClient();
  return useMutation<BasketCompositionState, Error, BasketCompositionRequest | null>({
    mutationFn: (source) =>
      source === null
        ? adminApi.refreshBasketComposition(id)
        : adminApi.putBasketComposition(id, source),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

/** SKU по кодам из xlsx с одной колонкой «Сап код»; на сервере ничего не сохраняется. */
export function useReadSkuCodesFile() {
  return useMutation<SkuCodesFileResult, Error, File>({
    mutationFn: (file) => adminApi.readSkuCodesFile(file),
  });
}
