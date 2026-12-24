import type { AdminApi } from "./admin-api";
import { apiClient, sessionClient } from "./client";
import { env } from "@/shared/config/env";
import { delegateCatalog, delegateLocations, delegateSettings } from "./delegate";
import { delegateBasketSetup, delegateBaskets, delegateImports } from "./delegate-baskets";
import { delegateAssignments } from "./delegate-assignments";
import { delegateCompetitors } from "./delegate-competitors";
import { delegateMetrics } from "./delegate-metrics";
import { delegateReview } from "./delegate-review";
import { delegateExports } from "./delegate-exports";
import { delegateDashboard, delegateOperatorProfile, delegatePhotos } from "./delegate-dashboard";
import { delegateNotifications } from "./delegate-notifications";
import { delegateIndexes } from "./delegate-indexes";
import { delegateSkuPricing } from "./delegate-sku-pricing";
import { delegateWidgets } from "./delegate-widgets";
import { createRealAdminApi } from "./real/real-admin-api";

/**
 * Реализация выбирается `VITE_API_MOCK`. Мок подгружается динамическим `import()` под условием `import.meta.env.DEV`:
 * в production-сборке условие заменяется на `false`, ветка вырезается вместе с чанком, и тестовые учётные записи
 * в бандл не попадают (проверка: `grep` по `dist/`, см. README).
 */
const implementation: Promise<AdminApi> =
  import.meta.env.DEV && env.apiMock
    ? import("./mock").then((module) => module.createMockAdminApi())
    : Promise.resolve(createRealAdminApi({ session: sessionClient, api: apiClient }));

/** Единственная точка доступа UI к API админки. */
export const adminApi: AdminApi = {
  login: async (request) => (await implementation).login(request),
  logout: async () => (await implementation).logout(),
  me: async () => (await implementation).me(),
  listSessions: async () => (await implementation).listSessions(),
  revokeSession: async (id) => (await implementation).revokeSession(id),
  revokeOtherSessions: async () => (await implementation).revokeOtherSessions(),
  listRegions: async () => (await implementation).listRegions(),
  getRolesMatrix: async () => (await implementation).getRolesMatrix(),
  listUsers: async (query) => (await implementation).listUsers(query),
  createUser: async (body) => (await implementation).createUser(body),
  updateUser: async (id, body) => (await implementation).updateUser(id, body),
  resetUserPassword: async (id, password) => (await implementation).resetUserPassword(id, password),
  listOperators: async (query) => (await implementation).listOperators(query),
  getOperator: async (id) => (await implementation).getOperator(id),
  listOperatorAccessEvents: async (id, query) =>
    (await implementation).listOperatorAccessEvents(id, query),
  updateOperator: async (id, body) => (await implementation).updateOperator(id, body),
  createOperator: async (body) => (await implementation).createOperator(body),
  reissueOperatorInvitation: async (id) => (await implementation).reissueOperatorInvitation(id),
  revokeOperatorInvitation: async (id) => (await implementation).revokeOperatorInvitation(id),
  revokeOperatorAccess: async (id) => (await implementation).revokeOperatorAccess(id),
  restoreOperatorAccess: async (id) => (await implementation).restoreOperatorAccess(id),
  ...delegateCatalog(() => implementation),
  ...delegateLocations(() => implementation),
  ...delegateCompetitors(() => implementation),
  ...delegateSettings(() => implementation),
  ...delegateMetrics(() => implementation),
  ...delegateBaskets(() => implementation),
  ...delegateBasketSetup(() => implementation),
  ...delegateImports(() => implementation),
  ...delegateAssignments(() => implementation),
  ...delegateNotifications(() => implementation),
  ...delegateReview(() => implementation),
  ...delegateExports(() => implementation),
  ...delegateDashboard(() => implementation),
  ...delegatePhotos(() => implementation),
  ...delegateOperatorProfile(() => implementation),
  ...delegateIndexes(() => implementation),
  ...delegateSkuPricing(() => implementation),
  ...delegateWidgets(() => implementation),
};
