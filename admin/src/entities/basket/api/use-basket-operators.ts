import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type BasketOperatorsChange, type PutBasketOperatorsRequest } from "@/shared/api";
import { basketKeys } from "./basket-keys";

/** Операторы корзины: кто собирает её маркеты по умолчанию. */
export function useBasketOperators(id: string) {
  return useQuery({
    queryKey: basketKeys.operators(id),
    queryFn: () => adminApi.listBasketOperators(id),
  });
}

/** Новый состав; раздача идущей волны меняет и задания, поэтому устаревает всё. */
export function usePutBasketOperators(id: string) {
  const client = useQueryClient();
  return useMutation<BasketOperatorsChange, Error, PutBasketOperatorsRequest>({
    mutationFn: (body) => adminApi.putBasketOperators(id, body),
    onSuccess: () => client.invalidateQueries(),
  });
}
