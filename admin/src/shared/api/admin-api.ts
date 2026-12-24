import type {
  AccessEventPage,
  AccessEventsQuery,
  CreateOperatorRequest,
  UpdateOperatorRequest,
  Operator,
  OperatorPage,
  OperatorsQuery,
  OperatorWithInvitation,
  CreateOfficeUserRequest,
  LoginRequest,
  Me,
  OfficeUser,
  OfficeUserPage,
  Region,
  RolesMatrix,
  Session,
  UpdateOfficeUserRequest,
  UsersQuery,
} from "./types";
import type { AssignmentsApi } from "./assignments-api";
import type { BasketSetupApi } from "./basket-setup-api";
import type { BasketsApi } from "./baskets-api";
import type { CatalogApi } from "./catalog-api";
import type { ImportsApi } from "./imports-api";
import type { CompetitorsApi } from "./competitors-api";
import type { LocationsApi } from "./locations-api";
import type { MetricsApi } from "./metrics-api";
import type { ReviewApi } from "./review-api";
import type { ExportsApi } from "./exports-api";
import type { DashboardApi } from "./dashboard-api";
import type { OperatorProfileApi } from "./operator-profile-api";
import type { PhotosApi } from "./photos-api";
import type { NotificationsApi } from "./notifications-api";
import type { SettingsApi } from "./settings-api";
import type { SkuPricingApi } from "./sku-pricing-api";
import type { IndexesApi } from "./indexes-api";
import type { WidgetsApi } from "./widgets-api";

/**
 * Все вызовы админки к API. UI зависит только от этого интерфейса; реализаций две:
 * реальная (сгенерированный клиент) и мок в памяти для разработки без бэкенда.
 * Ошибки — `ApiError` / `NetworkError` / `UnexpectedResponseError` из `@pm/api-client`.
 */
export interface AdminApi
  extends
    CatalogApi,
    LocationsApi,
    CompetitorsApi,
    SettingsApi,
    MetricsApi,
    BasketsApi,
    BasketSetupApi,
    ImportsApi,
    AssignmentsApi,
    NotificationsApi,
    ReviewApi,
    ExportsApi,
    DashboardApi,
    PhotosApi,
    OperatorProfileApi,
    IndexesApi,
    SkuPricingApi,
    WidgetsApi {
  /** `POST /admin/auth/login`: 200 → `Me`; 401/403/422/429 — `ApiError`. */
  login: (request: LoginRequest) => Promise<Me>;
  /** `POST /admin/auth/logout`: всегда успешен, даже без сессии. */
  logout: () => Promise<void>;
  /** `GET /admin/me`: профиль текущей сессии; без сессии — 401. */
  me: () => Promise<Me>;
  /** `GET /admin/me/sessions`: свои активные сеансы, последние активные первыми. */
  listSessions: () => Promise<Session[]>;
  /** `DELETE /admin/me/sessions/{id}`: завершить один свой сеанс. */
  revokeSession: (id: string) => Promise<void>;
  /** `DELETE /admin/me/sessions`: завершить все, кроме текущего; возвращает число завершённых. */
  revokeOtherSessions: () => Promise<number>;
  /** `GET /admin/regions`: регионы в зоне видимости пользователя. */
  listRegions: () => Promise<Region[]>;
  /** `GET /admin/roles/matrix` (право `users.manage`). */
  getRolesMatrix: () => Promise<RolesMatrix>;
  /** `GET /admin/users` (право `users.manage`). */
  listUsers: (query: UsersQuery) => Promise<OfficeUserPage>;
  /** `POST /admin/users`: 201; 409 `USER_ALREADY_EXISTS`, 422 `VALIDATION_FAILED` / `PASSWORD_POLICY_VIOLATION`. */
  createUser: (body: CreateOfficeUserRequest) => Promise<OfficeUser>;
  /** `PATCH /admin/users/{id}`: 409 `LAST_SUPERADMIN` / `USER_ALREADY_EXISTS`. */
  updateUser: (id: string, body: UpdateOfficeUserRequest) => Promise<OfficeUser>;
  /** `POST /admin/users/{id}/reset-password`: 204; 422 `PASSWORD_POLICY_VIOLATION`. */
  resetUserPassword: (id: string, password: string) => Promise<void>;
  /** `GET /admin/operators` (`operators.view`): менеджер видит операторов своих регионов. */
  listOperators: (query: OperatorsQuery) => Promise<OperatorPage>;
  /** `GET /admin/operators/{id}`: карточка без ссылки; 403 чужой регион, 404. */
  getOperator: (id: string) => Promise<Operator>;
  /** `GET /admin/operators/{id}/access-events`: журнал доступа, новые первыми. */
  listOperatorAccessEvents: (id: string, query: AccessEventsQuery) => Promise<AccessEventPage>;
  /**
   * `POST /admin/operators` (`operators.manage`): 201 с оператором и ссылкой (показывается один раз);
   * 409 `OPERATOR_PHONE_TAKEN` / `INVITATION_ALREADY_ACTIVE`, 422, 503 (не задан бот).
   */
  /** `PATCH /admin/operators/{id}`: ФИО, телефон, регионы; 403 чужой регион, 409 `OPERATOR_PHONE_TAKEN`. */
  updateOperator: (id: string, body: UpdateOperatorRequest) => Promise<Operator>;
  createOperator: (body: CreateOperatorRequest) => Promise<OperatorWithInvitation>;
  /** `POST /admin/operators/{id}/invite`: новая ссылка, прежняя гаснет; только для `invited`, иначе 409 `OPERATOR_STATE_CONFLICT`. */
  reissueOperatorInvitation: (id: string) => Promise<OperatorWithInvitation>;
  /** `POST /admin/operators/{id}/invitation/revoke`: отозвать действующую ссылку; идемпотентно. */
  revokeOperatorInvitation: (id: string) => Promise<Operator>;
  /** `POST /admin/operators/{id}/revoke`: отвязать (статус `disabled`, сеансы гаснут, маркет освобождается); идемпотентно. */
  revokeOperatorAccess: (id: string) => Promise<Operator>;
  /** `POST /admin/operators/{id}/restore`: вернуть доступ новой ссылкой; только для `disabled`, иначе 409. */
  restoreOperatorAccess: (id: string) => Promise<OperatorWithInvitation>;
}
