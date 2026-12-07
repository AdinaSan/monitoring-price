import { NetworkError } from "@pm/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "@pm/ui";
import {
  countQueuedRows,
  nextRowBatch,
  removeRowChange,
  rowKeys,
  updateRowsData,
  withRow,
} from "@/entities/sku";
import { taskKeys } from "@/entities/task";
import { useCollectionApi } from "@/shared/api/collection";
import { SYNC_RETRY_DELAY_MS } from "@/shared/config/constants";
import { useLocale } from "@/shared/i18n/use-locale";
import { useOnline } from "@/shared/lib/network";
import { useLiveQuery } from "@/shared/lib/offline-db";

/**
 * Отправка очереди правок строк (WA-4.05, BE-4.06): пакетами `POST /app/sync/rows`, когда есть
 * связь. Принятые и конфликтные строки заменяются ответом сервера; о конфликте и отказе оператор
 * узнаёт сообщением. Сбой сети — повтор позже, очередь не теряется.
 */
export function RowSync() {
  const { t } = useTranslation();
  const locale = useLocale();
  const api = useCollectionApi();
  const client = useQueryClient();
  const online = useOnline();
  const queued = useLiveQuery(countQueuedRows, []) ?? 0;
  const running = useRef(false);

  useEffect(() => {
    if (queued === 0 || !online) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        for (let batch = await nextRowBatch(); batch.length > 0; batch = await nextRowBatch()) {
          const byKey = new Map(batch.map((item) => [item.key, item]));
          const { results } = await api.syncRows(
            batch.map((item) => ({
              key: item.key,
              row_id: item.rowId,
              saved_at: item.savedAt,
              change: item.change,
            })),
          );
          for (const result of results) {
            const item = byKey.get(result.key);
            if (!item) continue;
            if (result.row) {
              const row = result.row;
              updateRowsData(client, item.taskId, (data) => withRow(data, row));
            }
            if (result.status === "conflict")
              toast.warning(t("app.offline.conflict", { name: item.skuName }));
            if (result.status === "rejected" && result.error) {
              const reason = {
                ru: result.error.message_ru,
                uz: result.error.message_uz,
                en: result.error.message_en,
              }[locale];
              toast.error(t("app.offline.rejected", { name: item.skuName, reason }));
            }
            await removeRowChange(result.key);
            void client.invalidateQueries({ queryKey: rowKeys.task(item.taskId) });
          }
          void client.invalidateQueries({ queryKey: taskKeys.all });
        }
      } catch (error) {
        if (!(error instanceof NetworkError)) throw error;
        if (!cancelled) timer = setTimeout(() => void run(), SYNC_RETRY_DELAY_MS);
      } finally {
        running.current = false;
      }
    };
    void run();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, client, locale, online, queued, t]);

  return null;
}
