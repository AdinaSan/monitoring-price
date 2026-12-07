import type { AdminApi } from "../admin-api";
import { requireSuper, requireUser, type MockContext } from "./context";
import { buildMockMatrix } from "./permissions";
import { MOCK_REGIONS } from "./seed";

type DirectoryHandlers = Pick<AdminApi, "listRegions" | "getRolesMatrix">;

/** Справочники: регионы в зоне видимости и матрица прав ролей. */
export function createDirectoryHandlers(ctx: MockContext): DirectoryHandlers {
  return {
    listRegions: async () => {
      await ctx.pause();
      const me = requireUser(ctx).user;
      return me.all_regions ? [...MOCK_REGIONS] : me.regions;
    },
    getRolesMatrix: async () => {
      await ctx.pause();
      requireSuper(ctx);
      return buildMockMatrix();
    },
  };
}
