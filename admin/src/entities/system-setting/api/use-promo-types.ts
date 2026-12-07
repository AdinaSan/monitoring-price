import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type ArchiveFilter,
  type CreatePromoTypeRequest,
  type PromoDeleteOutcome,
  type PromoType,
  type UpdatePromoTypeRequest,
} from "@/shared/api";

export const promoTypeKeys = {
  all: ["promo-types"] as const,
  list: (archive: ArchiveFilter) => ["promo-types", archive] as const,
};

/** Типы промо в порядке показа (`GET /admin/promo-types`). */
export function usePromoTypes(archive: ArchiveFilter) {
  return useQuery({
    queryKey: promoTypeKeys.list(archive),
    queryFn: () => adminApi.listPromoTypes(archive),
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: promoTypeKeys.all });
}

export function useCreatePromoType() {
  const invalidate = useInvalidate();
  return useMutation<PromoType, Error, CreatePromoTypeRequest>({
    mutationFn: (body) => adminApi.createPromoType(body),
    onSuccess: invalidate,
  });
}

export function useUpdatePromoType() {
  const invalidate = useInvalidate();
  return useMutation<PromoType, Error, { id: string; body: UpdatePromoTypeRequest }>({
    mutationFn: ({ id, body }) => adminApi.updatePromoType(id, body),
    onSuccess: invalidate,
  });
}

/** Новый порядок: полный список id действующих типов. */
export function useReorderPromoTypes() {
  const invalidate = useInvalidate();
  return useMutation<PromoType[], Error, readonly string[]>({
    mutationFn: (ids) => adminApi.reorderPromoTypes(ids),
    onSuccess: invalidate,
  });
}

/** `deleted` — тип удалён, `archived` — уже использован в заданиях и ушёл в архив. */
export function useDeletePromoType() {
  const invalidate = useInvalidate();
  return useMutation<PromoDeleteOutcome, Error, string>({
    mutationFn: (id) => adminApi.deletePromoType(id),
    onSuccess: invalidate,
  });
}

export function useRestorePromoType() {
  const invalidate = useInvalidate();
  return useMutation<PromoType, Error, string>({
    mutationFn: (id) => adminApi.restorePromoType(id),
    onSuccess: invalidate,
  });
}
