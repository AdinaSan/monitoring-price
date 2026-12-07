/** Первая пауза переподключения к SSE, мс; дальше — вдвое больше на каждую попытку. */
export const SSE_RECONNECT_BASE_MS = 1_000;
/** Потолок паузы переподключения, мс. */
export const SSE_RECONNECT_MAX_MS = 30_000;
/** Серия событий за это окно обновляет кэш одним разом, мс. */
export const SSE_INVALIDATE_DEBOUNCE_MS = 300;
