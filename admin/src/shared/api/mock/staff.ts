import type { AdminApi } from "../admin-api";
import type { OfficeUser, RoleCounts, UsersQuery } from "../types";
import { requireSuper, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { MOCK_REGIONS, type MockUserRecord } from "./seed";
import {
  assertCreateBody,
  assertPasswordPolicy,
  knownRegionIds,
  lastSuperadminError,
  userExistsError,
  validationError,
} from "./staff-validation";

type StaffHandlers = Pick<
  AdminApi,
  "listUsers" | "createUser" | "updateUser" | "resetUserPassword"
>;

const DEFAULT_PAGE_SIZE = 20;

/** Счётчики по ролям — по тем же фильтрам, но без фильтра роли (как `meta.role_counts` на сервере). */
function countRoles(users: readonly OfficeUser[]): RoleCounts {
  return {
    manager: users.filter((user) => user.role === "manager").length,
    approver: users.filter((user) => user.role === "approver").length,
    super: users.filter((user) => user.role === "super").length,
  };
}

function matches(user: OfficeUser, query: UsersQuery): boolean {
  if (query.role && user.role !== query.role) return false;
  if (query.status && user.status !== query.status) return false;
  if (query.region_id && !user.all_regions && !user.regions.some((r) => r.id === query.region_id)) {
    return false;
  }
  const needle = query.q?.trim().toLowerCase();
  if (!needle) return true;
  return [user.full_name, user.login, user.email ?? ""].some((value) =>
    value.toLowerCase().includes(needle),
  );
}

function regionsByIds(ids: readonly string[]) {
  return MOCK_REGIONS.filter((region) => ids.includes(region.id));
}

function findRecord(ctx: MockContext, id: string): MockUserRecord {
  const record = ctx.users.find((item) => item.user.id === id);
  if (!record) throw notFoundError();
  return record;
}

function emailTaken(ctx: MockContext, email: string, exceptId?: string): boolean {
  const needle = email.toLowerCase();
  return ctx.users.some((item) => item.user.id !== exceptId && item.user.email === needle);
}

/** Не остаётся ли после изменения ни одного активного суперадмина. */
function wouldLoseLastSuper(ctx: MockContext, target: OfficeUser, next: OfficeUser): boolean {
  const wasActiveSuper = target.role === "super" && target.status === "active";
  const staysActiveSuper = next.role === "super" && next.status === "active";
  if (!wasActiveSuper || staysActiveSuper) return false;
  return !ctx.users.some(
    (item) =>
      item.user.id !== target.id && item.user.role === "super" && item.user.status === "active",
  );
}

/** Сотрудники офиса: список с фильтрами, создание, изменение, сброс пароля (только суперадмин). */
export function createStaffHandlers(ctx: MockContext): StaffHandlers {
  return {
    listUsers: async (query) => {
      await ctx.pause();
      requireSuper(ctx);
      const pageSize = query.page_size ?? DEFAULT_PAGE_SIZE;
      const page = query.page ?? 1;
      const found = ctx.users
        .map((item) => item.user)
        .filter((user) => matches(user, query))
        .sort((a, b) => a.full_name.localeCompare(b.full_name, "ru"));
      return {
        items: found.slice((page - 1) * pageSize, page * pageSize),
        meta: {
          page,
          page_size: pageSize,
          total: found.length,
          total_pages: Math.ceil(found.length / pageSize),
          role_counts: countRoles(
            ctx.users
              .map((item) => item.user)
              .filter((user) => matches(user, { ...query, role: undefined })),
          ),
        },
      };
    },
    createUser: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertCreateBody(body);
      const login = body.login.toLowerCase();
      if (ctx.users.some((item) => item.user.login === login)) throw userExistsError("login");
      if (emailTaken(ctx, body.email)) throw userExistsError("email");
      assertPasswordPolicy(body.password, login);
      const now = new Date(ctx.now()).toISOString();
      const user: OfficeUser = {
        id: ctx.nextId(),
        login,
        full_name: body.full_name.trim(),
        email: body.email.toLowerCase(),
        role: body.role,
        status: "active",
        language: body.language,
        all_regions: body.role === "super" || body.all_regions,
        regions: body.role === "super" ? [] : regionsFor(body.all_regions, body.region_ids),
        last_login_at: null,
        locked_until: null,
        created_at: now,
        updated_at: now,
      };
      ctx.users.push({ user, password: body.password });
      return user;
    },
    updateUser: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = findRecord(ctx, id);
      const role = body.role ?? record.user.role;
      const allRegions = role !== "super" && (body.all_regions ?? record.user.all_regions);
      const regionIds = allRegions
        ? MOCK_REGIONS.map((region) => region.id)
        : (body.region_ids ?? record.user.regions.map((region) => region.id));
      if (!knownRegionIds(regionIds) || (role !== "super" && regionIds.length === 0)) {
        throw validationError([{ path: "region_ids", code: "too_small", message: "too_small" }]);
      }
      if (body.email && emailTaken(ctx, body.email, id)) throw userExistsError("email");
      const next: OfficeUser = {
        ...record.user,
        full_name: body.full_name?.trim() ?? record.user.full_name,
        email: body.email?.toLowerCase() ?? record.user.email,
        role,
        status: body.status ?? record.user.status,
        language: body.language ?? record.user.language,
        all_regions: role === "super" || allRegions,
        regions: role === "super" ? [] : regionsByIds(regionIds),
        updated_at: new Date(ctx.now()).toISOString(),
      };
      if (wouldLoseLastSuper(ctx, record.user, next)) throw lastSuperadminError();
      record.user = next;
      if (next.status === "disabled") {
        ctx.sessions = ctx.sessions.filter((item) => item.userId !== id);
      }
      return next;
    },
    resetUserPassword: async (id, password) => {
      await ctx.pause();
      requireSuper(ctx);
      const record = findRecord(ctx, id);
      assertPasswordPolicy(password, record.user.login);
      record.password = password;
      record.user = { ...record.user, locked_until: null };
      ctx.sessions = ctx.sessions.filter((item) => item.userId !== id);
    },
  };
}

/** «Все регионы» — все регионы мока; иначе выбранные. */
function regionsFor(allRegions: boolean, regionIds: readonly string[] | undefined) {
  return allRegions ? [...MOCK_REGIONS] : regionsByIds(regionIds ?? []);
}
