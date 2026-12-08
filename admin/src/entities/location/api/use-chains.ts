import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  adminApi,
  IDS_QUERY_MAX,
  type Chain,
  type ChainsQuery,
  type CreateChainRequest,
  type UpdateChainRequest,
} from "@/shared/api";
import { chunk } from "@/shared/lib/chunk";
import { locationKeys } from "./location-keys";

/** Сети и базары (`GET /admin/chains`). */
export function useChains(query: ChainsQuery) {
  return useQuery({
    queryKey: locationKeys.chains(query),
    queryFn: () => adminApi.listChains(query),
    placeholderData: keepPreviousData,
  });
}

/** Сети по списку id (`GET /admin/chains?ids=`), включая архивные: названия для подписей, без листания страниц. */
export function useChainsByIds(ids: readonly string[]): Chain[] {
  return useQueries({
    queries: chunk(ids, IDS_QUERY_MAX).map((part) => {
      const query: ChainsQuery = { ids: part.join(","), page_size: IDS_QUERY_MAX, status: "all" };
      return { queryKey: locationKeys.chains(query), queryFn: () => adminApi.listChains(query) };
    }),
    combine: (results) => results.flatMap((result) => result.data?.items ?? []),
  });
}

export function useCreateChain() {
  const client = useQueryClient();
  return useMutation<Chain, Error, CreateChainRequest>({
    mutationFn: (body) => adminApi.createChain(body),
    onSuccess: () => client.invalidateQueries({ queryKey: locationKeys.all }),
  });
}

export function useUpdateChain() {
  const client = useQueryClient();
  return useMutation<Chain, Error, { id: string; body: UpdateChainRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateChain(id, body),
    onSuccess: () => client.invalidateQueries({ queryKey: locationKeys.all }),
  });
}

/** Архив сети архивирует и все её маркеты — об этом предупреждает подтверждение. */
export function useSetChainArchived() {
  const client = useQueryClient();
  return useMutation<Chain, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveChain(id) : adminApi.restoreChain(id),
    onSuccess: () => client.invalidateQueries({ queryKey: locationKeys.all }),
  });
}
