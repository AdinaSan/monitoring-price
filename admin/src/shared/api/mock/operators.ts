import type { AdminApi } from "../admin-api";
import type { Operator } from "../types";
import type { MockContext } from "./context";
import {
  botUnavailableError,
  claimPhone,
  findOperator,
  issueInvitation,
  logEvent,
  matchesQuery,
  MOCK_BOT_UNAVAILABLE_PHONE_SUFFIX,
  normalizePhone,
  requireOperatorsPermission,
  revokeActiveInvitation,
  stateConflictError,
  visibleOperators,
} from "./operators-helpers";
import { MOCK_LOCK_TIMEOUT_MINUTES } from "./dashboard-lists";
import { operatorActivity } from "./operator-activity";
import type { MockOperatorRecord } from "./operators-seed";
import type { MonitoringWorld } from "./monitoring-types";
import { resolveMockRegions } from "./operator-regions";
import { validationError } from "./staff-validation";

type OperatorHandlers = Pick<
  AdminApi,
  | "listOperators"
  | "getOperator"
  | "listOperatorAccessEvents"
  | "createOperator"
  | "updateOperator"
  | "reissueOperatorInvitation"
  | "revokeOperatorInvitation"
  | "revokeOperatorAccess"
  | "restoreOperatorAccess"
>;

const DEFAULT_PAGE_SIZE = 20;
const LOCK_TIMEOUT_MS = MOCK_LOCK_TIMEOUT_MINUTES * 60_000;

function paginate<T>(items: readonly T[], page: number, pageSize: number) {
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    meta: {
      page,
      page_size: pageSize,
      total: items.length,
      total_pages: Math.ceil(items.length / pageSize),
    },
  };
}

/** Возврат из архива: новая ссылка и две записи журнала. */
function restoreAccess(ctx: MockContext, record: MockOperatorRecord) {
  const issued = issueInvitation(ctx, record);
  logEvent(ctx, record, "access_restored");
  logEvent(ctx, record, "invite_created");
  return issued;
}

/**
 * Операторы (`/admin/operators…`): список с фильтрами, карточка, журнал доступа, создание со ссылкой,
 * перевыпуск, отзыв ссылки, отвязка и восстановление. Права `operators.view` / `operators.manage`
 * и региональная зона менеджера — как на бэкенде; ошибки — `OPERATOR_PHONE_TAKEN`, `OPERATOR_STATE_CONFLICT`,
 * 503 (телефон на `0503`), 403 чужой регион.
 */
export function createOperatorHandlers(ctx: MockContext, world: MonitoringWorld): OperatorHandlers {
  return {
    listOperators: async (query) => {
      await ctx.pause();
      const { user } = requireOperatorsPermission(ctx, "view");
      const found = visibleOperators(ctx)
        .map((item) => item.operator)
        .filter((operator) => matchesQuery(operator, query))
        .sort((a, b) => a.full_name.localeCompare(b.full_name, "ru"))
        .map((operator) => ({
          ...operator,
          activity: operatorActivity(world, user, operator, LOCK_TIMEOUT_MS),
        }));
      return paginate(found, query.page ?? 1, query.page_size ?? DEFAULT_PAGE_SIZE);
    },
    getOperator: async (id) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      return findOperator(ctx, id).operator;
    },
    listOperatorAccessEvents: async (id, query) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "view");
      return paginate(
        findOperator(ctx, id).events,
        query.page ?? 1,
        query.page_size ?? DEFAULT_PAGE_SIZE,
      );
    },
    createOperator: async (body) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const fullName = body.full_name.trim();
      if (fullName === "") {
        throw validationError([{ path: "full_name", code: "too_small", message: "too_small" }]);
      }
      const phone = normalizePhone(body.phone);
      const regions = resolveMockRegions(ctx, body);
      const archived = claimPhone(ctx, phone, { restoreArchived: body.restore_archived });
      if (phone.endsWith(MOCK_BOT_UNAVAILABLE_PHONE_SUFFIX)) throw botUnavailableError();
      if (archived) {
        archived.operator = { ...archived.operator, ...regions, full_name: fullName };
        return restoreAccess(ctx, archived);
      }
      const now = new Date(ctx.now()).toISOString();
      const operator: Operator = {
        id: ctx.nextId(),
        full_name: fullName,
        phone,
        ...regions,
        language: "ru",
        status: "invited",
        access: "no_invitation",
        telegram_id: null,
        invitation: null,
        last_login_at: null,
        created_at: now,
        updated_at: now,
      };
      const record = { operator, events: [] };
      ctx.operators.push(record);
      const issued = issueInvitation(ctx, record);
      logEvent(ctx, record, "invite_created");
      return issued;
    },
    updateOperator: async (id, body) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const record = findOperator(ctx, id);
      const regions = resolveMockRegions(ctx, body, record.operator);
      const phone = body.phone === undefined ? record.operator.phone : normalizePhone(body.phone);
      claimPhone(ctx, phone, { exceptId: id });
      record.operator = {
        ...record.operator,
        ...regions,
        full_name: body.full_name?.trim() ?? record.operator.full_name,
        phone,
        updated_at: new Date(ctx.now()).toISOString(),
      };
      return record.operator;
    },
    reissueOperatorInvitation: async (id) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const record = findOperator(ctx, id);
      if (record.operator.status !== "invited") {
        throw stateConflictError(record.operator.status, ["invited"]);
      }
      const previous = record.operator.invitation?.id ?? null;
      revokeActiveInvitation(ctx, record);
      const issued = issueInvitation(ctx, record);
      logEvent(ctx, record, "invite_reissued", { previous_invitation_id: previous });
      return issued;
    },
    revokeOperatorInvitation: async (id) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const record = findOperator(ctx, id);
      const invitationId = record.operator.invitation?.id ?? null;
      if (revokeActiveInvitation(ctx, record)) {
        record.operator = { ...record.operator, access: "no_invitation" };
        logEvent(ctx, record, "invite_revoked", { invitation_revoked: invitationId });
      }
      return record.operator;
    },
    revokeOperatorAccess: async (id) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const record = findOperator(ctx, id);
      if (record.operator.status === "disabled") return record.operator;
      revokeActiveInvitation(ctx, record);
      record.operator = {
        ...record.operator,
        status: "disabled",
        access: "unlinked",
        updated_at: new Date(ctx.now()).toISOString(),
      };
      logEvent(ctx, record, "access_disabled", { sessions_revoked: 1, released_task_id: null });
      return record.operator;
    },
    restoreOperatorAccess: async (id) => {
      await ctx.pause();
      requireOperatorsPermission(ctx, "manage");
      const record = findOperator(ctx, id);
      if (record.operator.status !== "disabled") {
        throw stateConflictError(record.operator.status, ["disabled"]);
      }
      return restoreAccess(ctx, record);
    },
  };
}
