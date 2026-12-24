import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type Competitor,
  type CompetitorsQuery,
  type CompetitorStoreInput,
  type CreateCompetitorRequest,
} from "@/shared/api";
import { locationKeys } from "./location-keys";

/** Конкуренты с маркетами внутри (`GET /admin/competitors`). */
export function useCompetitors(query: CompetitorsQuery) {
  return useQuery({
    queryKey: locationKeys.competitors(query),
    queryFn: () => adminApi.listCompetitors(query),
    placeholderData: keepPreviousData,
  });
}

/** Новый конкурент сразу с маркетами. */
export function useCreateCompetitor() {
  const client = useQueryClient();
  return useMutation<Competitor, Error, CreateCompetitorRequest>({
    mutationFn: (body) => adminApi.createCompetitor(body),
    onSuccess: () => client.invalidateQueries({ queryKey: locationKeys.all }),
  });
}

/** Новые маркеты существующего конкурента. */
export function useAddCompetitorStores() {
  const client = useQueryClient();
  return useMutation<Competitor, Error, { id: string; stores: readonly CompetitorStoreInput[] }>({
    mutationFn: ({ id, stores }) => adminApi.addCompetitorStores(id, stores),
    onSuccess: () => client.invalidateQueries({ queryKey: locationKeys.all }),
  });
}
