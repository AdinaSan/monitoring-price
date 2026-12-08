import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CreateOurStoreRequest,
  type OurStoreDetail,
  type OurStorePriceInput,
  type OurStorePricesQuery,
  type OurStoresQuery,
  type UpdateOurStoreRequest,
} from "@/shared/api";
import { locationKeys } from "./location-keys";

/** Наши магазины (`GET /admin/our-stores`). */
export function useOurStores(query: OurStoresQuery, enabled = true) {
  return useQuery({
    queryKey: locationKeys.ourStores(query),
    queryFn: () => adminApi.listOurStores(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useOurStore(id: string | null) {
  return useQuery({
    queryKey: locationKeys.ourStore(id ?? ""),
    queryFn: () => adminApi.getOurStore(id ?? ""),
    enabled: id !== null,
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: locationKeys.all });
}

export function useCreateOurStore() {
  const invalidate = useInvalidate();
  return useMutation<OurStoreDetail, Error, CreateOurStoreRequest>({
    mutationFn: (body) => adminApi.createOurStore(body),
    onSuccess: invalidate,
  });
}

export function useUpdateOurStore() {
  const invalidate = useInvalidate();
  return useMutation<OurStoreDetail, Error, { id: string; body: UpdateOurStoreRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateOurStore(id, body),
    onSuccess: invalidate,
  });
}

export function useSetOurStoreArchived() {
  const invalidate = useInvalidate();
  return useMutation<OurStoreDetail, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveOurStore(id) : adminApi.restoreOurStore(id),
    onSuccess: invalidate,
  });
}

/** Цены нашего магазина по позициям корзин (`GET /admin/our-stores/{id}/prices`). */
export function useOurStorePrices(id: string, query: OurStorePricesQuery, enabled = true) {
  return useQuery({
    queryKey: locationKeys.prices(id, query),
    queryFn: () => adminApi.listOurStorePrices(id, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Позиции корзин без цены магазина (`GET /admin/our-stores/{id}/prices/missing`) — для создания цен. */
export function useOurStorePriceGaps(id: string, query: OurStorePricesQuery, enabled: boolean) {
  return useQuery({
    queryKey: locationKeys.priceGaps(id, query),
    queryFn: () => adminApi.listOurStorePriceGaps(id, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Массовое сохранение цен одним запросом (до 500 позиций): новые создаются, существующие обновляются. */
export function useSaveOurStorePrices(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (items: readonly OurStorePriceInput[]) => adminApi.upsertOurStorePrices(id, items),
    onSuccess: invalidate,
  });
}

export function useRemoveOurStorePrice(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (basketItemId: string) => adminApi.removeOurStorePrice(id, basketItemId),
    onSuccess: invalidate,
  });
}
