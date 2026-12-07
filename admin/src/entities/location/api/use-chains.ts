import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type Chain,
  type ChainsQuery,
  type CreateChainRequest,
  type UpdateChainRequest,
} from "@/shared/api";
import { locationKeys } from "./location-keys";

/** Сети и базары (`GET /admin/chains`). */
export function useChains(query: ChainsQuery) {
  return useQuery({
    queryKey: locationKeys.chains(query),
    queryFn: () => adminApi.listChains(query),
    placeholderData: keepPreviousData,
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
