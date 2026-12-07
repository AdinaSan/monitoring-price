import type { AppApi, AppLanguage, AppSession } from "@/shared/api/app";
import { gateFromLoginError, isRevokedError, revokedContact } from "./gate-from-error";
import type { TokenStore } from "./token-store";
import { SessionUnavailableError, type SessionGate, type SessionState } from "./types";

export interface SessionManagerDeps {
  api: AppApi;
  tokens: TokenStore;
  /** Сырой initData текущего запуска (из фасада Telegram). */
  getInitData: () => string | undefined;
}

export interface SessionManager {
  getState: () => SessionState;
  subscribe: (listener: () => void) => () => void;
  /** Первый вход по initData. Повторные вызовы (StrictMode) возвращают тот же промис. */
  start: () => Promise<void>;
  /** Повтор входа с экрана «Нет связи». */
  retry: () => Promise<void>;
  /**
   * Тихий повторный вход по initData для `refreshAuth` HTTP-клиента: клиент вызывает его на 401
   * (параллельные 401 делит у себя) и сам повторяет запрос один раз. `true` — токен обновлён;
   * `false` — вход не удался (экран-заглушка уже выставлен, либо обрыв связи без смены экрана).
   */
  refreshSession: () => Promise<boolean>;
  /** Текущий токен сессии из памяти — для потоков, которые ходят мимо HTTP-клиента (SSE). */
  getToken: () => string | null;
  /**
   * Выполняет защищённый запрос: ждёт вход, если токена ещё нет, и переводит `OPERATOR_REVOKED`
   * в экран «доступ отключён». Повтор на 401 делает HTTP-клиент, не менеджер.
   */
  run: <T>(call: () => Promise<T>) => Promise<T>;
  /** Сохраняет язык оператора на сервере; вне сессии ничего не делает. */
  saveLanguage: (language: AppLanguage) => Promise<void>;
  /** Один раз за запуск сохраняет язык, если в профиле он ещё не выбран. */
  saveLanguageOnce: (language: AppLanguage) => Promise<void>;
}

export function createSessionManager(deps: SessionManagerDeps): SessionManager {
  const { api, tokens } = deps;
  const listeners = new Set<() => void>();
  let state: SessionState = { status: "loading" };
  let loginInFlight: Promise<AppSession> | null = null;
  let started: Promise<void> | null = null;
  let languageSaved = false;

  function setState(next: SessionState): void {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function setGate(gate: SessionGate): void {
    tokens.clear();
    setState({ status: "gate", gate });
  }

  async function authenticate(): Promise<AppSession> {
    const initData = deps.getInitData();
    if (!initData) {
      setGate({ kind: "reopen" });
      throw new SessionUnavailableError();
    }
    try {
      const session = await api.loginWithTelegram(initData);
      tokens.set(session.token);
      setState({ status: "authenticated", session });
      return session;
    } catch (error) {
      const gate = gateFromLoginError(error);
      // Тихий повторный вход при обрыве связи не должен выбрасывать оператора из открытого экрана.
      if (!(gate.kind === "network" && state.status === "authenticated")) setGate(gate);
      throw error;
    }
  }

  /** Единственный вход в полёте: все вызывающие ждут один и тот же запрос. */
  function login(): Promise<AppSession> {
    loginInFlight ??= authenticate().finally(() => {
      loginInFlight = null;
    });
    return loginInFlight;
  }

  async function refreshSession(): Promise<boolean> {
    try {
      await login();
      return true;
    } catch {
      return false;
    }
  }

  async function run<T>(call: () => Promise<T>): Promise<T> {
    if (state.status === "gate") throw new SessionUnavailableError();
    if (tokens.get() === null) await login();
    try {
      return await call();
    } catch (error) {
      if (isRevokedError(error)) setGate({ kind: "revoked", contact: revokedContact(error) });
      throw error;
    }
  }

  async function saveLanguage(language: AppLanguage): Promise<void> {
    if (state.status !== "authenticated") return;
    await run(() => api.updateLanguage(language));
  }

  function begin(): Promise<void> {
    setState({ status: "loading" });
    return login().then(
      () => undefined,
      () => undefined,
    );
  }

  return {
    getToken: () => tokens.get(),
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      started ??= begin();
      return started;
    },
    retry() {
      started = begin();
      return started;
    },
    refreshSession,
    run,
    saveLanguage,
    async saveLanguageOnce(language) {
      if (languageSaved) return;
      languageSaved = true;
      try {
        await saveLanguage(language);
      } catch (error) {
        languageSaved = false;
        throw error;
      }
    },
  };
}
