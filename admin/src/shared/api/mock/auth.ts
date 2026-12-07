import { z } from "zod";
import type { AdminApi } from "../admin-api";
import { LOGIN_MAX_LENGTH, LOGIN_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "../limits";
import { requireUser, toMe, type MockContext, type MockStorage } from "./context";
import { HTTP, mockError } from "./errors";
import { MOCK_NO_ROLE_LOGIN, MOCK_PASSWORD, MOCK_SUPERADMIN_CONTACT } from "./seed";
import { startSession } from "./sessions-store";

/** Сколько неудачных попыток подряд приводят к блокировке (параметр системы на бэкенде). */
export const MOCK_MAX_ATTEMPTS = 5;
/** Длительность блокировки, мс. */
export const MOCK_LOCK_DURATION_MS = 15 * 60 * 1000;
const MS_IN_SECOND = 1000;
export const SESSION_STORAGE_KEY = "pm-admin-mock-session";

const loginBodySchema = z.object({
  login: z.string().min(LOGIN_MIN_LENGTH).max(LOGIN_MAX_LENGTH),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

type AuthHandlers = Pick<AdminApi, "login" | "logout" | "me">;

function lockedError(ctx: MockContext, until: number) {
  return mockError(
    HTTP.locked,
    "AUTH_LOCKED",
    {
      ru: "Слишком много попыток входа. Повторите позже.",
      uz: "Kirishga urinishlar juda koʻp. Keyinroq qayta urinib koʻring.",
      en: "Too many sign-in attempts. Try again later.",
    },
    {
      locked_until: new Date(until).toISOString(),
      retry_after_seconds: Math.max(0, Math.ceil((until - ctx.now()) / MS_IN_SECOND)),
    },
  );
}

function registerFailure(ctx: MockContext, key: string) {
  const state = ctx.failures.get(key) ?? { count: 0, lockedUntil: null };
  state.count += 1;
  ctx.failures.set(key, state);
  if (state.count >= MOCK_MAX_ATTEMPTS) {
    state.lockedUntil = ctx.now() + MOCK_LOCK_DURATION_MS;
    return lockedError(ctx, state.lockedUntil);
  }
  return mockError(
    HTTP.unauthorized,
    "AUTH_INVALID_CREDENTIALS",
    {
      ru: "Неверный логин или пароль.",
      uz: "Login yoki parol notoʻgʻri.",
      en: "Wrong login or password.",
    },
    { attempts_left: MOCK_MAX_ATTEMPTS - state.count },
  );
}

function deniedError(reason: "disabled" | "no_role") {
  return mockError(
    HTTP.forbidden,
    "AUTH_ACCESS_DENIED",
    {
      ru: "Нет доступа к админке.",
      uz: "Admin panelga ruxsat yoʻq.",
      en: "No access to the admin panel.",
    },
    { reason, contact: MOCK_SUPERADMIN_CONTACT },
  );
}

function invalidBodyError(error: z.ZodError) {
  return mockError(
    HTTP.unprocessable,
    "VALIDATION_FAILED",
    {
      ru: "Данные не прошли проверку.",
      uz: "Maʼlumotlar tekshiruvdan oʻtmadi.",
      en: "The data failed validation.",
    },
    {
      fields: error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: issue.code,
        message: issue.message,
      })),
    },
  );
}

function writeStoredLogin(storage: MockStorage | null, login: string | null): void {
  try {
    if (login === null) storage?.removeItem(SESSION_STORAGE_KEY);
    else storage?.setItem(SESSION_STORAGE_KEY, login);
  } catch {
    // без хранилища сессия мока живёт до перезагрузки вкладки
  }
}

/** Вход, выход и профиль: все исходы контракта `admin-auth.md`. */
export function createAuthHandlers(ctx: MockContext): AuthHandlers {
  return {
    login: async (request) => {
      await ctx.pause();
      const parsed = loginBodySchema.safeParse(request);
      if (!parsed.success) throw invalidBodyError(parsed.error);
      const key = parsed.data.login.toLowerCase();
      const failure = ctx.failures.get(key);
      if (failure?.lockedUntil && failure.lockedUntil > ctx.now()) {
        throw lockedError(ctx, failure.lockedUntil);
      }
      if (failure?.lockedUntil) ctx.failures.delete(key);

      const known = ctx.users.find((item) => item.user.login === key);
      const passwordOk = (known?.password ?? MOCK_PASSWORD) === parsed.data.password;
      if ((!known && key !== MOCK_NO_ROLE_LOGIN) || !passwordOk) {
        throw registerFailure(ctx, key);
      }
      ctx.failures.delete(key);
      if (!known) throw deniedError("no_role");
      if (known.user.status === "disabled") throw deniedError("disabled");

      startSession(ctx, known.user.id);
      writeStoredLogin(ctx.storage, known.user.login);
      return toMe(known);
    },
    logout: async () => {
      await ctx.pause();
      ctx.sessions = ctx.sessions.filter((item) => item.session.id !== ctx.currentSessionId);
      ctx.currentSessionId = null;
      writeStoredLogin(ctx.storage, null);
    },
    me: async () => {
      await ctx.pause();
      return toMe(requireUser(ctx));
    },
  };
}
