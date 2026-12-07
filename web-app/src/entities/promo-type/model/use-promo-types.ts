import { useQuery } from "@tanstack/react-query";
import type { Locale } from "@pm/i18n";
import { useCollectionApi } from "@/shared/api/collection";
import type { AppPromoType } from "@/shared/api/contracts/collection";
import { PROMO_TYPES_STALE_MS } from "@/shared/config/constants";

const PROMO_TYPES_KEY = ["promo-types"] as const;

/** Механики промо (`GET /app/promo-types`): справочник меняется редко, кэш на время смены. */
export function usePromoTypes() {
  const api = useCollectionApi();
  return useQuery({
    queryKey: PROMO_TYPES_KEY,
    queryFn: () => api.getPromoTypes(),
    staleTime: PROMO_TYPES_STALE_MS,
  });
}

/** Название механики на языке интерфейса. */
export function promoTypeName(type: AppPromoType, locale: Locale): string {
  return { ru: type.name_ru, uz: type.name_uz, en: type.name_en }[locale];
}
