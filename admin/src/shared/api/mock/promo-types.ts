import type { AdminApi } from "../admin-api";
import type { PromoType } from "../types";
import { matchesArchive, MOCK_NOW_ISO } from "./common";
import { requireSuper, requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";
import { seedPromoTypes } from "./promo-types-seed";
import { catalogCodeTakenError, catalogItemProtectedError } from "./settings-errors";
import { validationError } from "./staff-validation";

type PromoHandlers = Pick<
  AdminApi,
  | "listPromoTypes"
  | "createPromoType"
  | "updatePromoType"
  | "reorderPromoTypes"
  | "deletePromoType"
  | "restorePromoType"
>;

const BUNDLE_MAX = 99;
const CODE_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;

function assertValid(body: {
  name_ru?: string;
  name_uz?: string;
  name_en?: string;
  paid_qty?: number | null;
  free_qty?: number | null;
}): void {
  const issues: { path: string; code: string; message: string }[] = [];
  for (const path of ["name_ru", "name_uz", "name_en"] as const) {
    if (body[path]?.trim() === "") {
      issues.push({ path, code: "invalid", message: "Required" });
    }
  }
  const { paid_qty: paid, free_qty: free } = body;
  if (((paid ?? null) === null) !== ((free ?? null) === null)) {
    issues.push({
      path: paid == null ? "paid_qty" : "free_qty",
      code: "invalid",
      message: "paid_qty and free_qty go together",
    });
  }
  for (const [path, value] of [
    ["paid_qty", paid],
    ["free_qty", free],
  ] as const) {
    if (value != null && (!Number.isInteger(value) || value < 1 || value > BUNDLE_MAX)) {
      issues.push({ path, code: "invalid", message: "Expected an integer from 1 to 99" });
    }
  }
  if (issues.length > 0) throw validationError(issues);
}

/** Типы промо (`/admin/promo-types`): порядок, встроенные защищены, удаление → `deleted` или `archived`. */
export function createPromoTypeHandlers(ctx: MockContext): PromoHandlers {
  const types = seedPromoTypes();
  const find = (id: string): PromoType => {
    const found = types.find((item) => item.id === id);
    if (!found) throw notFoundError();
    return found;
  };
  const ordered = () => [...types].sort((a, b) => a.sort_order - b.sort_order);

  return {
    listPromoTypes: async (archive) => {
      await ctx.pause();
      requireUser(ctx);
      return ordered().filter((item) => matchesArchive(item.archived_at, archive));
    },
    createPromoType: async (body) => {
      await ctx.pause();
      requireSuper(ctx);
      assertValid(body);
      const code = body.code ?? `custom_${types.length + 1}`;
      if (!CODE_PATTERN.test(code)) {
        throw validationError([{ path: "code", code: "invalid", message: "Invalid code" }]);
      }
      if (types.some((item) => item.code === code)) throw catalogCodeTakenError("code", code);
      const created: PromoType = {
        ...body,
        code,
        id: ctx.nextId(),
        sort_order: types.length,
        is_system: false,
        archived_at: null,
        created_at: MOCK_NOW_ISO,
        updated_at: MOCK_NOW_ISO,
      };
      types.push(created);
      return created;
    },
    updatePromoType: async (id, body) => {
      await ctx.pause();
      requireSuper(ctx);
      const type = find(id);
      const onlyVisibility = Object.keys(body).every((key) => key === "is_visible");
      if (type.is_system && !onlyVisibility) throw catalogItemProtectedError();
      assertValid(body);
      return Object.assign(type, body, { updated_at: MOCK_NOW_ISO });
    },
    reorderPromoTypes: async (ids) => {
      await ctx.pause();
      requireSuper(ctx);
      const active = types.filter((item) => item.archived_at === null);
      if (ids.length !== active.length || !active.every((item) => ids.includes(item.id))) {
        throw validationError([{ path: "ids", code: "invalid", message: "Expected all types" }]);
      }
      ids.forEach((id, index) => {
        find(id).sort_order = index;
      });
      return ordered();
    },
    deletePromoType: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      const type = find(id);
      if (type.is_system) throw catalogItemProtectedError();
      // Тип, использованный в заданиях, не удаляется, а уходит в архив; в моке — коды `used_…`.
      if (type.code.startsWith("used_")) {
        type.archived_at = MOCK_NOW_ISO;
        return "archived";
      }
      types.splice(types.indexOf(type), 1);
      return "deleted";
    },
    restorePromoType: async (id) => {
      await ctx.pause();
      requireSuper(ctx);
      return Object.assign(find(id), { archived_at: null });
    },
  };
}
