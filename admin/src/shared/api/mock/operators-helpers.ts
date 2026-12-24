import type {
  AccessEvent,
  Operator,
  OperatorsQuery,
  OperatorWithInvitation,
  Region,
} from "../types";
import { requireUser, type MockContext } from "./context";
import { forbiddenError, HTTP, mockError, notFoundError } from "./errors";
import type { MockOperatorRecord } from "./operators-seed";
import { permissionsOf } from "./permissions";
import { validationError } from "./staff-validation";

export const MOCK_INVITATION_TTL_HOURS = 72;
const HOUR_MS = 3_600_000;
const BOT_LINK_BASE = "https://t.me/korzinka_prices_bot?start=";
/** Телефон с таким окончанием в dev-моке вызывает 503 «не задано имя бота». */
export const MOCK_BOT_UNAVAILABLE_PHONE_SUFFIX = "0503";
const LOCAL_PHONE_DIGITS = 9;
const COUNTRY_CODE = "998";
const FULL_PHONE_DIGITS = 12;

/** Текущий сотрудник с нужным правом по матрице; иначе 403 с перечнем нужных прав. */
export function requireOperatorsPermission(ctx: MockContext, permission: "view" | "manage") {
  const record = requireUser(ctx);
  const required = `operators.${permission}` as const;
  if (!permissionsOf(record.user.role).includes(required)) throw forbiddenError([required]);
  return record;
}

/** Регион оператора доступен сотруднику: суперадмин видит все, остальные — свои. */
export function inScope(ctx: MockContext, region: Region): boolean {
  const record = requireUser(ctx);
  return record.user.all_regions || record.user.regions.some((item) => item.id === region.id);
}

/** Хотя бы один регион оператора доступен сотруднику. */
function worksInScope(ctx: MockContext, operator: Operator): boolean {
  return operator.regions.some((region) => inScope(ctx, region));
}

/** 403 `region_not_allowed`: чужой регион. */
export function foreignRegionError() {
  return mockError(
    HTTP.forbidden,
    "FORBIDDEN",
    {
      ru: "Этот оператор из чужого региона.",
      uz: "Bu operator boşqa hududdan.",
      en: "This operator belongs to another region.",
    },
    { reason: "region_not_allowed" },
  );
}

/** Операторы для списка: чужие регионы менеджера скрыты. */
export function visibleOperators(ctx: MockContext): MockOperatorRecord[] {
  return ctx.operators.filter((item) => worksInScope(ctx, item.operator));
}

/** Оператор по id; нет — 404, чужой регион — 403 `region_not_allowed`. */
export function findOperator(ctx: MockContext, id: string): MockOperatorRecord {
  const record = ctx.operators.find((item) => item.operator.id === id);
  if (!record) throw notFoundError();
  if (!worksInScope(ctx, record.operator)) throw foreignRegionError();
  return record;
}

/** Цифры телефона → E.164 (`+998…`); без кода страны номер считается узбекским. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === LOCAL_PHONE_DIGITS) return `+${COUNTRY_CODE}${digits}`;
  if (digits.length === FULL_PHONE_DIGITS && digits.startsWith(COUNTRY_CODE)) return `+${digits}`;
  throw validationError([{ path: "phone", code: "invalid_phone", message: "invalid_phone" }]);
}

function phoneTakenError(details: Record<string, unknown>) {
  return mockError(
    HTTP.conflict,
    "OPERATOR_PHONE_TAKEN",
    {
      ru: "Этот номер телефона уже есть в системе.",
      uz: "Bu telefon raqami tizimda allaqaçon mavjud.",
      en: "This phone number is already in the system.",
    },
    { field: "phone", ...details },
  );
}

/**
 * Номер занят — 409 с причиной, как на бэкенде: чужой регион без имени, архив, другой оператор.
 * `restoreArchived` — вернуть запись оператора из архива вместо отказа; свободен — `undefined`.
 */
export function claimPhone(
  ctx: MockContext,
  phone: string,
  { exceptId, restoreArchived = false }: { exceptId?: string; restoreArchived?: boolean } = {},
): MockOperatorRecord | undefined {
  const holder = ctx.operators.find(
    ({ operator }) => operator.phone === phone && operator.id !== exceptId,
  );
  if (!holder) return undefined;
  const { id, full_name, status } = holder.operator;
  if (!worksInScope(ctx, holder.operator)) throw phoneTakenError({ reason: "other_region" });
  if (status !== "disabled")
    throw phoneTakenError({ reason: "operator", operator: { id, full_name } });
  if (restoreArchived) return holder;
  throw phoneTakenError({ reason: "archived_operator", operator: { id, full_name } });
}

export function stateConflictError(status: Operator["status"], allowed: readonly string[]) {
  return mockError(
    HTTP.conflict,
    "OPERATOR_STATE_CONFLICT",
    {
      ru: "Это действие недоступно для оператора в текущем статусе.",
      uz: "Bu amal operatorning joriy holatida mavjud emas.",
      en: "This action is not available for the operator in the current status.",
    },
    { status, allowed: [...allowed] },
  );
}

export function botUnavailableError() {
  return mockError(
    503,
    "SERVICE_UNAVAILABLE",
    {
      ru: "Имя Telegram-бота не задано на сервере: ссылку не собрать.",
      uz: "Serverda Telegram bot nomi belgilanmagan: havola yaratib bölmaydi.",
      en: "The Telegram bot name is not configured on the server: the link cannot be built.",
    },
    { reason: "telegram_bot_username_not_configured" },
  );
}

/** Новая запись журнала доступа от имени текущего сотрудника. */
export function logEvent(
  ctx: MockContext,
  record: MockOperatorRecord,
  event: AccessEvent["event"],
  details: AccessEvent["details"] = null,
): void {
  const actor = requireUser(ctx).user;
  record.events.unshift({
    id: ctx.nextId(),
    created_at: new Date(ctx.now()).toISOString(),
    event,
    actor: { id: actor.id, full_name: actor.full_name },
    telegram_id: null,
    phone: null,
    invitation_id: record.operator.invitation?.id ?? null,
    details,
  });
}

/** Гасит действующую ссылку; возвращает true, если она была. */
export function revokeActiveInvitation(ctx: MockContext, record: MockOperatorRecord): boolean {
  const { invitation } = record.operator;
  if (invitation?.status !== "active") return false;
  record.operator = {
    ...record.operator,
    invitation: { ...invitation, status: "revoked" },
    updated_at: new Date(ctx.now()).toISOString(),
  };
  return true;
}

/** Выдаёт новую ссылку: оператор в статусе `invited`, доступ «Ожидает активации»; ссылка видна только в ответе. */
export function issueInvitation(
  ctx: MockContext,
  record: MockOperatorRecord,
): OperatorWithInvitation {
  const now = ctx.now();
  const id = ctx.nextId();
  const expiresAt = new Date(now + MOCK_INVITATION_TTL_HOURS * HOUR_MS).toISOString();
  const createdAt = new Date(now).toISOString();
  record.operator = {
    ...record.operator,
    status: "invited",
    access: "awaiting_activation",
    telegram_id: null,
    invitation: {
      id,
      status: "active",
      created_at: createdAt,
      expires_at: expiresAt,
      used_at: null,
    },
    updated_at: createdAt,
  };
  return {
    operator: record.operator,
    invitation: {
      id,
      link: `${BOT_LINK_BASE}${id.replace(/-/g, "")}`,
      expires_at: expiresAt,
      ttl_hours: MOCK_INVITATION_TTL_HOURS,
    },
  };
}

export function matchesQuery(operator: Operator, query: OperatorsQuery): boolean {
  const statuses = query.status?.split(",").filter((item) => item !== "");
  if (statuses && statuses.length > 0 && !statuses.includes(operator.status)) return false;
  if (query.access && operator.access !== query.access) return false;
  if (query.region_id && !operator.regions.some((region) => region.id === query.region_id)) {
    return false;
  }
  const needle = query.q?.trim().toLowerCase();
  if (!needle) return true;
  const digits = needle.replace(/\D/g, "");
  return (
    operator.full_name.toLowerCase().includes(needle) ||
    (digits !== "" && operator.phone.replace(/\D/g, "").includes(digits))
  );
}
