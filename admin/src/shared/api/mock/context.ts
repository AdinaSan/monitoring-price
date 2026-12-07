import type { Me, Session } from "../types";
import type { MockOperatorRecord } from "./operators-seed";
import { forbiddenError, unauthorizedError } from "./errors";
import { permissionsOf } from "./permissions";
import { MOCK_REGIONS, type MockUserRecord } from "./seed";

export interface MockSessionRecord {
  session: Session;
  userId: string;
}

export interface FailureState {
  count: number;
  lockedUntil: number | null;
}

/** Хранилище «сессии» мока между перезагрузками вкладки. */
export type MockStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface MockContext {
  users: MockUserRecord[];
  operators: MockOperatorRecord[];
  sessions: MockSessionRecord[];
  failures: Map<string, FailureState>;
  /** Id текущего сеанса; `null` — не вошли. */
  currentSessionId: string | null;
  storage: MockStorage | null;
  now: () => number;
  /** Имитация задержки сети. */
  pause: () => Promise<void>;
  nextId: () => string;
}

/** Профиль `Me` по записи сотрудника: права из матрицы, у суперадмина — полный список регионов. */
export function toMe(record: MockUserRecord): Me {
  const { user } = record;
  return {
    id: user.id,
    login: user.login,
    full_name: user.full_name,
    email: user.email ?? "",
    role: user.role,
    language: user.language,
    all_regions: user.all_regions,
    regions: user.all_regions ? [...MOCK_REGIONS] : user.regions,
    permissions: permissionsOf(user.role),
    created_at: user.created_at,
    auth_method: "password",
    // Устаревшее поле схемы `Me`: подписки теперь живут в `/admin/me/email-subscriptions`.
    notification_subscriptions: [],
  };
}

/** Текущий сотрудник по сеансу; без сеанса или при отключённой записи — 401. */
export function requireUser(ctx: MockContext): MockUserRecord {
  const sessionRecord = ctx.sessions.find((item) => item.session.id === ctx.currentSessionId);
  const record = ctx.users.find((item) => item.user.id === sessionRecord?.userId);
  if (record?.user.status !== "active") throw unauthorizedError();
  return record;
}

/** Действие только для суперадмина (`users.manage`). */
export function requireSuper(ctx: MockContext): MockUserRecord {
  const record = requireUser(ctx);
  if (record.user.role !== "super") throw forbiddenError();
  return record;
}
