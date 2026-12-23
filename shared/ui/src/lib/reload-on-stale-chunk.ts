/** Ключ sessionStorage: когда страницу последний раз обновляли из-за устаревшего файла. */
const STORAGE_KEY = "pm.stale-chunk-reload";
/** Не чаще раза в минуту: если файла нет и после обновления, показываем ошибку, а не цикл. */
const MIN_INTERVAL_MS = 60_000;

function reloadedRecently(now: number): boolean {
  const last = Number(sessionStorage.getItem(STORAGE_KEY) ?? 0);
  return now - last < MIN_INTERVAL_MS;
}

/**
 * Вкладка открыта до выкладки новой версии, а нужный файл раздела уже заменён: сервер отвечает 404,
 * Vite сообщает `vite:preloadError`. Обновляем страницу один раз — откроется новая версия.
 */
export function reloadOnStaleChunk(reload: () => void = () => window.location.reload()): void {
  window.addEventListener("vite:preloadError", (event) => {
    const now = Date.now();
    if (!navigator.onLine || reloadedRecently(now)) return;
    event.preventDefault();
    sessionStorage.setItem(STORAGE_KEY, String(now));
    reload();
  });
}
