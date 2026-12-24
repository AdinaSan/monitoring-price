import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  adminApi,
  type GenerateWaveRequest,
  type UpdateWaveRequest,
  type VersionItemsQuery,
} from "@/shared/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { basketKeys } from "./basket-keys";

const VERSIONS_PAGE_SIZE = 20;
const WAVES_LIMIT = 5;

/** Версии корзины (от новых к старым). */
export function useBasketVersions(id: string, page: number) {
  return useQuery({
    queryKey: basketKeys.versions(id, page),
    queryFn: () => adminApi.listBasketVersions(id, page, VERSIONS_PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
}

/** Состав версии с поиском; `versionId = null` — окно закрыто, запрос не идёт. */
export function useVersionItems(id: string, versionId: string | null, query: VersionItemsQuery) {
  return useQuery({
    queryKey: basketKeys.version(id, versionId ?? "", query),
    queryFn: () => adminApi.getBasketVersion(id, versionId ?? "", query),
    enabled: versionId !== null,
    placeholderData: keepPreviousData,
  });
}

/** Сравнение двух версий; пока обе не выбраны, запрос не идёт. */
export function useCompareVersions(id: string, fromId: string | null, toId: string | null) {
  return useQuery({
    queryKey: basketKeys.compare(id, fromId ?? "", toId ?? ""),
    queryFn: () => adminApi.compareBasketVersions(id, fromId ?? "", toId ?? ""),
    enabled: fromId !== null && toId !== null,
  });
}

/** Последние волны корзины (только чтение). */
export function useBasketWaves(id: string) {
  return useQuery({
    queryKey: basketKeys.waves(id),
    queryFn: () => adminApi.listWaves({ basket_id: id, page: 1, page_size: WAVES_LIMIT }),
  });
}

/** «Создать волну сейчас»: идемпотентно, `created = false` — волна уже есть. */
export function useGenerateWave(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: GenerateWaveRequest) => adminApi.generateWave(id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: basketKeys.all }),
  });
}

/** Новый последний день сбора идущей волны: срок виден и на дашборде, поэтому устаревает всё. */
export function useUpdateWave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateWaveRequest }) =>
      adminApi.updateWave(id, body),
    onSuccess: () => client.invalidateQueries(),
  });
}
