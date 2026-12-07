import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";

/** Регионы в зоне видимости (`GET /admin/regions`) — для форм и фильтров; шапка берёт их из `Me.regions`. */
export function useRegions() {
  return useQuery({ queryKey: ["regions"], queryFn: () => adminApi.listRegions() });
}
