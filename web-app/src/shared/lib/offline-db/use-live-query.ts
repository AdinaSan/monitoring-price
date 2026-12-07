import { liveQuery } from "dexie";
import { useEffect, useState } from "react";

/**
 * Живой запрос к IndexedDB: перерисовка при любом изменении данных запроса (Dexie `liveQuery`).
 * `deps` — от чего зависит запрос; `undefined` — данные ещё читаются.
 */
export function useLiveQuery<T>(query: () => Promise<T>, deps: readonly unknown[]): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({ next: setValue });
    return () => subscription.unsubscribe();
    // Запрос пересоздаётся только при смене зависимостей, как у useMemo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
