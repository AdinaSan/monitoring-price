import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMarkActual } from "@/entities/sku";
import { collectionErrorMessage } from "@/shared/api/collection";
import { useLocale } from "@/shared/i18n/use-locale";

export interface ActualNotice {
  tone: "info" | "error";
  text: string;
}

/**
 * «✓ Актуально» для одной строки и «Остальные N — актуальны» для категории (`POST /app/rows/actual`).
 * После пакетной отметки сообщает, сколько строк сервер пропустил (нет прошлой цены, проверено офисом).
 */
export function useActualActions(taskId: string) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { markActual, isPending } = useMarkActual(taskId);
  const [notice, setNotice] = useState<ActualNotice | null>(null);

  async function run(body: Parameters<typeof markActual>[0], report: boolean): Promise<void> {
    setNotice(null);
    try {
      const response = await markActual(body);
      if (report && response.skipped.length > 0) {
        setNotice({
          tone: "info",
          text: t("app.sku.actual_result", {
            updated: response.updated.length,
            skipped: response.skipped.length,
          }),
        });
      }
    } catch (error) {
      setNotice({ tone: "error", text: collectionErrorMessage(error, locale) });
    }
  }

  return {
    isPending,
    notice,
    clearNotice: () => setNotice(null),
    /** Одна строка: `row_ids: [id]`. */
    markRow: (rowId: string) => run({ task_id: taskId, row_ids: [rowId] }, false),
    /** Все ещё не отмеченные строки категории. */
    markRest: (categoryId: string) =>
      run({ task_id: taskId, category_id: categoryId, only_not_marked: true }, true),
  };
}
