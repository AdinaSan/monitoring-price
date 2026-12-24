import type { components, operations } from "@pm/api-client";

export * from "./types-baskets";
export * from "./types-basket-setup";
export * from "./types-assignments";
export * from "./types-notifications";
export * from "./types-metrics";
export * from "./types-review";
export * from "./types-exports";
export * from "./types-dashboard";
export * from "./types-photos";
export * from "./types-widgets";
export * from "./types-operator-profile";
export * from "./types-indexes";
export * from "./types-sku-pricing";
export * from "./types-competitors";

type Schemas = components["schemas"];

/** Типы API берутся из сгенерированной схемы `@pm/api-client`, руками не описываются. */
export type Me = Schemas["Me"];
export type Region = Schemas["Region"];
export type Permission = Schemas["Permission"];
export type Session = Schemas["Session"];
export type OfficeUser = Schemas["OfficeUser"];
export type OfficeUserPage = Schemas["OfficeUserPage"];
export type PaginationMeta = Schemas["PaginationMeta"];
export type RolesMatrix = Schemas["RolesMatrixResponse"];
export type RolePermissions = Schemas["RolePermissions"];
export type LoginRequest = Schemas["AdminLoginRequest"];
export type CreateOfficeUserRequest = Schemas["CreateOfficeUserRequest"];
export type UpdateOfficeUserRequest = Schemas["UpdateOfficeUserRequest"];

export type Operator = Schemas["Operator"];
export type OperatorPage = Schemas["OperatorListPage"];
export type OperatorListItem = Schemas["OperatorListItem"];
export type OperatorWithInvitation = Schemas["OperatorWithInvitation"];
export type IssuedInvitation = Schemas["IssuedInvitation"];
export type CreateOperatorRequest = Schemas["CreateOperatorRequest"];
export type UpdateOperatorRequest = Schemas["UpdateOperatorRequest"];
export type AccessEvent = Schemas["AccessEvent"];
export type AccessEventPage = Schemas["AccessEventPage"];

export type AdminRole = Me["role"];
export type UiLanguage = Me["language"];
export type UserStatus = OfficeUser["status"];
export type RegionScope = RolePermissions["region_scope"];

/** Фильтры и страница списка сотрудников (`GET /admin/users`). */
export type UsersQuery = NonNullable<operations["usersList"]["parameters"]["query"]>;

/** Роли офиса в порядке показа; оператор в админку не входит. */
export const ADMIN_ROLES = ["manager", "approver", "super"] as const satisfies readonly AdminRole[];

export const USER_STATUSES = ["active", "disabled"] as const satisfies readonly UserStatus[];

export type OperatorStatus = Operator["status"];
export type OperatorAccess = Operator["access"];
export type AccessEventType = AccessEvent["event"];

/** Фильтры и страница списка операторов (`GET /admin/operators`); `status` — через запятую. */
export type OperatorsQuery = NonNullable<operations["operatorsList"]["parameters"]["query"]>;

/** Страница журнала доступа оператора (`GET /admin/operators/{id}/access-events`). */
export type AccessEventsQuery = NonNullable<
  operations["operatorsAccessEvents"]["parameters"]["query"]
>;

export const OPERATOR_STATUSES = [
  "invited",
  "active",
  "disabled",
] as const satisfies readonly OperatorStatus[];

export const OPERATOR_ACCESS_VALUES = [
  "linked",
  "awaiting_activation",
  "no_invitation",
  "unlinked",
] as const satisfies readonly OperatorAccess[];
export type RoleCounts = Schemas["RoleCounts"];

// ── Справочник SKU и категории ──
export type Category = Schemas["Category"];
export type CategoryPage = Schemas["CategoryPage"];
export type CreateCategoryRequest = Schemas["CreateCategoryRequest"];
export type UpdateCategoryRequest = Schemas["UpdateCategoryRequest"];
export type CategoriesQuery = NonNullable<operations["categoriesList"]["parameters"]["query"]>;
export type Sku = Schemas["Sku"];
export type SkuPage = Schemas["SkuPage"];
export type CreateSkuRequest = Schemas["CreateSkuRequest"];
export type UpdateSkuRequest = Schemas["UpdateSkuRequest"];
export type SkusQuery = NonNullable<operations["skusList"]["parameters"]["query"]>;
export type ProductGroup = Schemas["ProductGroup"];
export type PackUnit = Schemas["PackUnit"];
export type SkuSource = Schemas["SkuSource"];
export type ArchiveFilter = NonNullable<SkusQuery["archive"]>;
export type SkuSortField = NonNullable<SkusQuery["sort"]>;

export const PRODUCT_GROUPS = [
  "dry",
  "fresh",
  "non_food",
] as const satisfies readonly ProductGroup[];
export const PACK_UNITS = ["g", "kg", "ml", "l", "pcs"] as const satisfies readonly PackUnit[];
export const SKU_SOURCES = ["sap", "xlsx", "manual"] as const satisfies readonly SkuSource[];

// ── Регионы, города, сети, маркеты, наши магазины ──
export type RegionAdmin = Schemas["RegionAdmin"];
export type CreateRegionRequest = Schemas["CreateRegionRequest"];
export type UpdateRegionRequest = Schemas["UpdateRegionRequest"];
export type City = Schemas["City"];
export type CityPage = Schemas["CityPage"];
export type CreateCityRequest = Schemas["CreateCityRequest"];
export type UpdateCityRequest = Schemas["UpdateCityRequest"];
export type CitiesQuery = NonNullable<operations["citiesList"]["parameters"]["query"]>;
export type Chain = Schemas["Chain"];
export type ChainPage = Schemas["ChainPage"];
export type CreateChainRequest = Schemas["CreateChainRequest"];
export type UpdateChainRequest = Schemas["UpdateChainRequest"];
export type ChainsQuery = NonNullable<operations["chainsList"]["parameters"]["query"]>;
export type ChainKind = Chain["kind"];
export type Store = Schemas["Store"];
export type StoreDetail = Schemas["StoreDetail"];
export type StorePage = Schemas["StorePage"];
export type CreateStoreRequest = Schemas["CreateStoreRequest"];
export type UpdateStoreRequest = Schemas["UpdateStoreRequest"];
export type StoresQuery = NonNullable<operations["storesList"]["parameters"]["query"]>;
export type BoundBasket = Schemas["BoundBasket"];
export type OurStore = Schemas["OurStore"];
export type OurStoreDetail = Schemas["OurStoreDetail"];
export type OurStorePage = Schemas["OurStorePage"];
export type CreateOurStoreRequest = Schemas["CreateOurStoreRequest"];
export type UpdateOurStoreRequest = Schemas["UpdateOurStoreRequest"];
export type OurStoresQuery = NonNullable<operations["ourStoresList"]["parameters"]["query"]>;
export type OurStorePrice = Schemas["OurStorePrice"];
export type OurStorePricePage = Schemas["OurStorePricePage"];
export type OurStorePriceGap = Schemas["OurStorePriceGap"];
export type OurStorePriceGapPage = Schemas["OurStorePriceGapPage"];
export type OurStorePricesQuery = NonNullable<
  operations["ourStorePricesList"]["parameters"]["query"]
>;
export type OurStorePriceInput = Schemas["UpsertOurStorePricesRequest"]["items"][number];
export type LocationStatus = NonNullable<StoresQuery["status"]>;
export type StoreRole = Store["role"];
export type ReserveMode = NonNullable<Store["reserve_mode"]>;
export type SetStoreRoleRequest = Schemas["SetStoreRoleRequest"];

/** Роли маркета в сети и регионе: основной (его цены идут в PI) и резервный. */
export const STORE_ROLES = ["primary", "reserve"] as const satisfies readonly StoreRole[];
/** Режимы резервного: вся корзина каждую волну или только SKU, которых нет у основного. */
export const RESERVE_MODES = ["full", "missing_only"] as const satisfies readonly ReserveMode[];

export const CHAIN_KINDS = ["chain", "bazaar"] as const satisfies readonly ChainKind[];

// ── Параметры системы и типы промо ──
export type SystemParameter = Schemas["SystemParameter"];
export type ParameterKey = SystemParameter["key"];
export type ParameterGroup = SystemParameter["group"];
export type ParameterValue = Schemas["ParameterValue"];
export type PromoType = Schemas["PromoType"];
export type CreatePromoTypeRequest = Schemas["CreatePromoTypeRequest"];
export type UpdatePromoTypeRequest = Schemas["UpdatePromoTypeRequest"];
export type PromoIndexRule = PromoType["index_rule"];
export type PromoInputField = PromoType["input_fields"][number];
export type PromoDeleteOutcome = Schemas["PromoTypeDeleteResult"]["outcome"];

export const PARAMETER_GROUPS = [
  "tasks",
  "access",
  "index",
  "waves",
  "notifications",
  "storage",
  "contacts",
] as const satisfies readonly ParameterGroup[];
export const PROMO_INDEX_RULES = [
  "count",
  "separate",
  "exclude",
] as const satisfies readonly PromoIndexRule[];
export const PROMO_INPUT_FIELDS = [
  "regular_price",
  "promo_until",
  "discount_percent",
  "mechanic_note",
  "card_price",
] as const satisfies readonly PromoInputField[];
