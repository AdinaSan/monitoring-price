import type {
  ArchiveFilter,
  CreatePromoTypeRequest,
  ParameterKey,
  ParameterValue,
  PromoDeleteOutcome,
  PromoType,
  SystemParameter,
  UpdatePromoTypeRequest,
} from "./types";

/** Параметры системы и типы промо (`Admin · Settings · Parameters`, `· Promo types`). Запись — `settings.manage`. */
export interface SettingsApi {
  /** `GET /admin/params`: 28 параметров в порядке показа, сгруппированы по `group`. */
  listParameters: () => Promise<SystemParameter[]>;
  /** `PATCH /admin/params/{key}`: 422 `PARAMETER_VALUE_INVALID` с `details.reason`. */
  updateParameter: (key: ParameterKey, value: ParameterValue) => Promise<SystemParameter>;
  /** `GET /admin/promo-types?archive=` в порядке `sort_order`. */
  listPromoTypes: (archive: ArchiveFilter) => Promise<PromoType[]>;
  /** 409 `CATALOG_CODE_TAKEN`. */
  createPromoType: (body: CreatePromoTypeRequest) => Promise<PromoType>;
  /** Встроенный тип можно только скрыть (`is_visible`); иное — 409 `CATALOG_ITEM_PROTECTED`. */
  updatePromoType: (id: string, body: UpdatePromoTypeRequest) => Promise<PromoType>;
  /** `PUT /admin/promo-types/order`: полный список id в новом порядке. */
  reorderPromoTypes: (ids: readonly string[]) => Promise<PromoType[]>;
  /** `deleted` — удалён совсем, `archived` — использован в заданиях и ушёл в архив. */
  deletePromoType: (id: string) => Promise<PromoDeleteOutcome>;
  restorePromoType: (id: string) => Promise<PromoType>;
}
