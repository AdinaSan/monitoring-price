import type { AdminApi } from "../admin-api";
import { requireUser, type MockContext } from "./context";
import { notFoundError } from "./errors";

type SessionHandlers = Pick<AdminApi, "listSessions" | "revokeSession" | "revokeOtherSessions">;

/** Сеансы текущего пользователя: список, завершение одного и всех остальных. */
export function createSessionHandlers(ctx: MockContext): SessionHandlers {
  return {
    listSessions: async () => {
      await ctx.pause();
      const me = requireUser(ctx);
      return ctx.sessions
        .filter((item) => item.userId === me.user.id)
        .map((item) => ({ ...item.session, current: item.session.id === ctx.currentSessionId }))
        .sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at));
    },
    revokeSession: async (id) => {
      await ctx.pause();
      const me = requireUser(ctx);
      const target = ctx.sessions.find(
        (item) => item.session.id === id && item.userId === me.user.id,
      );
      if (!target) throw notFoundError();
      ctx.sessions = ctx.sessions.filter((item) => item !== target);
      if (id === ctx.currentSessionId) ctx.currentSessionId = null;
    },
    revokeOtherSessions: async () => {
      await ctx.pause();
      const me = requireUser(ctx);
      const others = ctx.sessions.filter(
        (item) => item.userId === me.user.id && item.session.id !== ctx.currentSessionId,
      );
      ctx.sessions = ctx.sessions.filter((item) => !others.includes(item));
      return others.length;
    },
  };
}
