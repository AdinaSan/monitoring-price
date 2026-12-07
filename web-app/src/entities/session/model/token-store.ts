/**
 * Токен сессии Mini App живёт только в памяти страницы: не в localStorage и не в CloudStorage
 * (контракт `app-auth.md`). После перезапуска Mini App токен получают заново по initData.
 */
export interface TokenStore {
  get: () => string | null;
  set: (token: string) => void;
  clear: () => void;
}

export function createTokenStore(): TokenStore {
  let token: string | null = null;
  return {
    get: () => token,
    set: (value) => {
      token = value;
    },
    clear: () => {
      token = null;
    },
  };
}
