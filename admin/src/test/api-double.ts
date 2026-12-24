import type { AdminApi } from "@/shared/api/admin-api";
import { delegateCatalog, delegateLocations, delegateSettings } from "@/shared/api/delegate";
import {
  delegateBasketSetup,
  delegateBaskets,
  delegateImports,
} from "@/shared/api/delegate-baskets";
import { delegateAssignments } from "@/shared/api/delegate-assignments";
import { delegateCompetitors } from "@/shared/api/delegate-competitors";
import { delegateMetrics } from "@/shared/api/delegate-metrics";
import { delegateReview } from "@/shared/api/delegate-review";
import { delegateExports } from "@/shared/api/delegate-exports";
import {
  delegateDashboard,
  delegateOperatorProfile,
  delegatePhotos,
} from "@/shared/api/delegate-dashboard";
import { delegateNotifications } from "@/shared/api/delegate-notifications";
import { delegateIndexes } from "@/shared/api/delegate-indexes";
import { delegateSkuPricing } from "@/shared/api/delegate-sku-pricing";
import { delegateWidgets } from "@/shared/api/delegate-widgets";
import { createMockAdminApi } from "@/shared/api/mock";

let current: AdminApi = createMockAdminApi({ delayMs: 0, storage: null });

/** Подменяет адаптер API свежим моком без задержек и хранилища: каждый тест начинает с чистого состояния. */
export function resetTestAdminApi(now?: () => number): AdminApi {
  current = createMockAdminApi({ delayMs: 0, storage: null, now });
  return current;
}

/** Текущий тестовый адаптер: тесты могут шпионить за его методами (`vi.spyOn`). */
export function currentTestAdminApi(): AdminApi {
  return current;
}

/** Делегирует вызовы текущему тестовому адаптеру; им подменяется `adminApi` из `@/shared/api/instance`. */
export const delegatingAdminApi: AdminApi = {
  login: (request) => current.login(request),
  logout: () => current.logout(),
  me: () => current.me(),
  listSessions: () => current.listSessions(),
  revokeSession: (id) => current.revokeSession(id),
  revokeOtherSessions: () => current.revokeOtherSessions(),
  listRegions: () => current.listRegions(),
  getRolesMatrix: () => current.getRolesMatrix(),
  listUsers: (query) => current.listUsers(query),
  createUser: (body) => current.createUser(body),
  updateUser: (id, body) => current.updateUser(id, body),
  resetUserPassword: (id, password) => current.resetUserPassword(id, password),
  listOperators: (query) => current.listOperators(query),
  getOperator: (id) => current.getOperator(id),
  listOperatorAccessEvents: (id, query) => current.listOperatorAccessEvents(id, query),
  updateOperator: (id, body) => current.updateOperator(id, body),
  createOperator: (body) => current.createOperator(body),
  reissueOperatorInvitation: (id) => current.reissueOperatorInvitation(id),
  revokeOperatorInvitation: (id) => current.revokeOperatorInvitation(id),
  revokeOperatorAccess: (id) => current.revokeOperatorAccess(id),
  restoreOperatorAccess: (id) => current.restoreOperatorAccess(id),
  ...delegateCatalog(() => Promise.resolve(current)),
  ...delegateLocations(() => Promise.resolve(current)),
  ...delegateCompetitors(() => Promise.resolve(current)),
  ...delegateSettings(() => Promise.resolve(current)),
  ...delegateMetrics(() => Promise.resolve(current)),
  ...delegateBaskets(() => Promise.resolve(current)),
  ...delegateBasketSetup(() => Promise.resolve(current)),
  ...delegateImports(() => Promise.resolve(current)),
  ...delegateAssignments(() => Promise.resolve(current)),
  ...delegateNotifications(() => Promise.resolve(current)),
  ...delegateReview(() => Promise.resolve(current)),
  ...delegateExports(() => Promise.resolve(current)),
  ...delegateDashboard(() => Promise.resolve(current)),
  ...delegatePhotos(() => Promise.resolve(current)),
  ...delegateOperatorProfile(() => Promise.resolve(current)),
  ...delegateIndexes(() => Promise.resolve(current)),
  ...delegateSkuPricing(() => Promise.resolve(current)),
  ...delegateWidgets(() => Promise.resolve(current)),
};
