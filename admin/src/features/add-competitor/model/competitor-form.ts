import type { TFunction } from "i18next";
import { z } from "zod";
import { NONE } from "@/entities/location";
import {
  CHAIN_KINDS,
  COMPETITOR_STORES_MAX,
  type Competitor,
  type CompetitorStoreInput,
  type CreateCompetitorRequest,
} from "@/shared/api";

const NAME_MAX = 120;
const ADDRESS_MAX = 300;
/** «Пока не сравнивать»: явный выбор вместо забытого поля. */
export const COMPARE_LATER = "later";

/** Правила формы; тексты ошибок — на языке интерфейса. */
export function competitorFormSchema(t: TFunction) {
  const name = z
    .string()
    .trim()
    .min(1, t("competitors.err_name"))
    .max(NAME_MAX, t("competitors.err_too_long"));
  const store = z.object({
    region_id: z.string(),
    city_id: z.string().refine((value) => value !== NONE, t("competitors.err_city")),
    name,
    address: z.string().trim().max(ADDRESS_MAX, t("competitors.err_too_long")),
    our_store_id: z.string(),
  });
  return z
    .object({
      name,
      kind: z.enum(CHAIN_KINDS),
      prices_differ: z.boolean(),
      stores: z.array(store).min(1).max(COMPETITOR_STORES_MAX),
    })
    .superRefine((values, context) => {
      const seen = new Set<string>();
      values.stores.forEach((item, index) => {
        const key = `${item.city_id} ${item.name.toLowerCase()}`;
        if (item.city_id !== NONE && seen.has(key)) {
          context.addIssue({
            code: "custom",
            path: ["stores", index, "name"],
            message: t("competitors.err_store_twice"),
          });
        }
        seen.add(key);
        if (values.kind === "bazaar" && item.our_store_id === NONE) {
          context.addIssue({
            code: "custom",
            path: ["stores", index, "our_store_id"],
            message: t("competitors.err_our_store"),
          });
        }
      });
    });
}

export type CompetitorFormValues = z.infer<ReturnType<typeof competitorFormSchema>>;
export type StoreFormValues = CompetitorFormValues["stores"][number];

/** Пустой маркет; регион — как у предыдущего: филиалы обычно вносят подряд по одному региону. */
export function emptyStore(regionId: string = NONE): StoreFormValues {
  return { region_id: regionId, city_id: NONE, name: "", address: "", our_store_id: NONE };
}

/** Начальные значения: новый конкурент или новый маркет существующего. */
export function initialValues(competitor: Competitor | null): CompetitorFormValues {
  return {
    name: competitor?.name ?? "",
    kind: competitor?.kind ?? "chain",
    prices_differ: competitor?.prices_differ ?? false,
    stores: [emptyStore()],
  };
}

export function toStoreInputs(values: CompetitorFormValues): CompetitorStoreInput[] {
  return values.stores.map((item) => ({
    city_id: item.city_id,
    name: item.name,
    ...(item.address === "" ? {} : { address: item.address }),
    ...(values.kind === "bazaar" && item.our_store_id !== COMPARE_LATER
      ? { our_store_id: item.our_store_id }
      : {}),
  }));
}

export function toCreateRequest(values: CompetitorFormValues): CreateCompetitorRequest {
  return {
    name: values.name,
    kind: values.kind,
    prices_differ: values.kind === "chain" && values.prices_differ,
    stores: toStoreInputs(values),
  };
}
