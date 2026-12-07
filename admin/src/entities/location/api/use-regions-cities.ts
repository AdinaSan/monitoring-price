import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  type CitiesQuery,
  type City,
  type CreateCityRequest,
  type CreateRegionRequest,
  type LocationStatus,
  type RegionAdmin,
  type UpdateCityRequest,
  type UpdateRegionRequest,
} from "@/shared/api";
import { locationKeys } from "./location-keys";

/** Регионы со счётчиками городов, маркетов и наших магазинов (`GET /admin/regions`). */
export function useRegionsAdmin(status: LocationStatus) {
  return useQuery({
    queryKey: locationKeys.regions(status),
    queryFn: () => adminApi.listRegionsAdmin(status),
  });
}

function useInvalidateLocations() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: locationKeys.all });
}

export function useCreateRegion() {
  const invalidate = useInvalidateLocations();
  return useMutation<RegionAdmin, Error, CreateRegionRequest>({
    mutationFn: (body) => adminApi.createRegion(body),
    onSuccess: invalidate,
  });
}

export function useUpdateRegion() {
  const invalidate = useInvalidateLocations();
  return useMutation<RegionAdmin, Error, { id: string; body: UpdateRegionRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateRegion(id, body),
    onSuccess: invalidate,
  });
}

export function useSetRegionArchived() {
  const invalidate = useInvalidateLocations();
  return useMutation<RegionAdmin, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveRegion(id) : adminApi.restoreRegion(id),
    onSuccess: invalidate,
  });
}

/** Города (`GET /admin/cities`); фильтр по региону, `status` по умолчанию — действующие. */
export function useCities(query: CitiesQuery, enabled = true) {
  return useQuery({
    queryKey: locationKeys.cities(query),
    queryFn: () => adminApi.listCities(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateCity() {
  const invalidate = useInvalidateLocations();
  return useMutation<City, Error, CreateCityRequest>({
    mutationFn: (body) => adminApi.createCity(body),
    onSuccess: invalidate,
  });
}

export function useUpdateCity() {
  const invalidate = useInvalidateLocations();
  return useMutation<City, Error, { id: string; body: UpdateCityRequest }>({
    mutationFn: ({ id, body }) => adminApi.updateCity(id, body),
    onSuccess: invalidate,
  });
}

export function useSetCityArchived() {
  const invalidate = useInvalidateLocations();
  return useMutation<City, Error, { id: string; archived: boolean }>({
    mutationFn: ({ id, archived }) =>
      archived ? adminApi.archiveCity(id) : adminApi.restoreCity(id),
    onSuccess: invalidate,
  });
}
