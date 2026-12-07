import { ApiError, ERROR_CODES, NetworkError, type ErrorCode } from "@pm/api-client";
import type { AppApi } from "../app-api";
import type { AppLanguage, AppOperator } from "../types";
import { MOCK_CONTACT, MOCK_OPERATOR, buildMockSession } from "./fixtures";
import type { MockScenario } from "./scenarios";

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

export interface MockAppApiOptions {
  scenario: MockScenario;
  /** После стольких защищённых запросов токен «истекает» (401 SESSION_EXPIRED); 0 — не истекает. */
  expireAfter: number;
  /** Имитация задержки сети, мс. */
  latencyMs: number;
  getToken: () => string | null;
  /** Как у HTTP-клиента: вызывается на 401, `true` — запрос повторяется один раз. */
  refreshAuth: () => Promise<boolean>;
}

function failure(status: number, code: ErrorCode, details: Record<string, unknown> | null) {
  return new ApiError({
    status,
    requestId: null,
    body: {
      code,
      message_ru: code,
      message_uz: code,
      message_en: code,
      details,
    },
  });
}

/**
 * Dev-мок API Mini App: работает только при `import.meta.env.DEV` и `VITE_API_MOCK=true`
 * (в prod-сборку не попадает). Повторяет контракт `backend/docs/contracts/app-auth.md`.
 */
export function createMockAppApi(options: MockAppApiOptions): AppApi {
  let issuedTokens = 0;
  let validToken: string | null = null;
  let requestsWithToken = 0;
  let operator: AppOperator = {
    ...MOCK_OPERATOR,
    language: options.scenario === "active-no-language" ? null : MOCK_OPERATOR.language,
  };

  const delay = () => new Promise<void>((resolve) => setTimeout(resolve, options.latencyMs));

  function assertLoginAllowed(initData: string): void {
    switch (options.scenario) {
      case "network-error":
        throw new NetworkError({ cause: null, requestId: null });
      case "invalid":
        throw failure(HTTP_UNAUTHORIZED, ERROR_CODES.TELEGRAM_INIT_DATA_INVALID, {
          reason: "signature",
        });
      case "not-registered":
        throw failure(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_NOT_REGISTERED, {});
      case "revoked":
        throw failure(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, { contact: MOCK_CONTACT });
      case "revoked-no-phone":
        throw failure(HTTP_FORBIDDEN, ERROR_CODES.OPERATOR_REVOKED, {
          contact: { ...MOCK_CONTACT, phone: null },
        });
      default:
        if (!initData) {
          throw failure(HTTP_UNAUTHORIZED, ERROR_CODES.TELEGRAM_INIT_DATA_INVALID, {
            reason: "malformed",
          });
        }
    }
  }

  async function authorized(): Promise<void> {
    await delay();
    const expired = options.expireAfter > 0 && requestsWithToken >= options.expireAfter;
    if (validToken === null || options.getToken() !== validToken || expired) {
      validToken = null;
      throw failure(HTTP_UNAUTHORIZED, ERROR_CODES.SESSION_EXPIRED, null);
    }
    requestsWithToken += 1;
  }

  /** Повторяет поведение HTTP-клиента: на 401 один раз `refreshAuth`, затем один повтор. */
  async function secured<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      const unauthorized = error instanceof ApiError && error.status === HTTP_UNAUTHORIZED;
      if (!unauthorized || !(await options.refreshAuth())) throw error;
      return call();
    }
  }

  return {
    async loginWithTelegram(initData) {
      await delay();
      assertLoginAllowed(initData);
      issuedTokens += 1;
      validToken = `mock-token-${issuedTokens}`;
      requestsWithToken = 0;
      return buildMockSession(validToken, operator);
    },
    getMe: () =>
      secured(async () => {
        await authorized();
        return operator;
      }),
    updateLanguage: (language: AppLanguage) =>
      secured(async () => {
        await authorized();
        operator = { ...operator, language };
      }),
  };
}
