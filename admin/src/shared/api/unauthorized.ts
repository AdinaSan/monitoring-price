type UnauthorizedHandler = () => void;

let handler: UnauthorizedHandler | null = null;

/** Приложение регистрирует реакцию на 401 любого запроса (сброс сессии и уход на вход). Возвращает отписку. */
export function setUnauthorizedHandler(next: UnauthorizedHandler): () => void {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

export function notifyUnauthorized(): void {
  handler?.();
}
