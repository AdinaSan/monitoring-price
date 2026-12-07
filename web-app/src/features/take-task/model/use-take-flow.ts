import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { rowKeys } from "@/entities/sku";
import { taskKeys } from "@/entities/task";
import {
  collectionErrorMessage,
  hasCollectionCode,
  readErrorDetails,
  useCollectionApi,
} from "@/shared/api/collection";
import {
  COLLECTION_ERROR,
  activeTaskDetailsSchema,
  taskLockedDetailsSchema,
  type ActiveTaskDetails,
  type AppTask,
  type TaskLockedDetails,
} from "@/shared/api/contracts/collection";
import { useLocale } from "@/shared/i18n/use-locale";
import { haptics } from "@/shared/lib/telegram";

/** Шторка, которую показывает ответ сервера на `take`. */
export type TakeSheet =
  | { kind: "switch"; target: AppTask; active: ActiveTaskDetails }
  | { kind: "busy"; target: AppTask; details: TaskLockedDetails };

export interface TakeNotice {
  /** Текст для плашки на экране. */
  text: string;
}

export interface UseTakeFlowOptions {
  /** Маркет взят: открыть список SKU. */
  onTaken: (task: AppTask) => void;
}

/**
 * Взятие маркета (`POST /app/tasks/{id}/take`) и все его развилки по контракту:
 * 409 `TASK_LOCKED` → шторка «Маркет занят»; 409 `OPERATOR_HAS_ACTIVE_TASK` → шторка «Освободить и перейти»
 * (повтор с `release_current: true`); 403 `TASK_NOT_AVAILABLE` и 410 `WAVE_CLOSED` → плашка и обновление списка.
 */
export function useTakeFlow({ onTaken }: UseTakeFlowOptions) {
  const { t } = useTranslation();
  const locale = useLocale();
  const api = useCollectionApi();
  const client = useQueryClient();
  const [sheet, setSheet] = useState<TakeSheet | null>(null);
  const [notice, setNotice] = useState<TakeNotice | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ task, releaseCurrent }: { task: AppTask; releaseCurrent: boolean }) =>
      api.takeTask(task.id, { release_current: releaseCurrent }),
  });

  const refreshTasks = () => client.invalidateQueries({ queryKey: taskKeys.all });

  function handleFailure(error: unknown, task: AppTask): void {
    if (hasCollectionCode(error, COLLECTION_ERROR.TASK_LOCKED)) {
      const details = readErrorDetails(error, taskLockedDetailsSchema);
      if (details) {
        setSheet({ kind: "busy", target: task, details });
        haptics.notify("warning");
        void refreshTasks();
        return;
      }
    }
    if (hasCollectionCode(error, COLLECTION_ERROR.OPERATOR_HAS_ACTIVE_TASK)) {
      const details = readErrorDetails(error, activeTaskDetailsSchema);
      if (details) {
        setSheet({ kind: "switch", target: task, active: details.active_task });
        return;
      }
    }
    setSheet(null);
    haptics.notify("error");
    if (hasCollectionCode(error, COLLECTION_ERROR.TASK_NOT_AVAILABLE)) {
      setNotice({ text: t("app.take.not_available") });
      void refreshTasks();
    } else if (hasCollectionCode(error, COLLECTION_ERROR.WAVE_CLOSED)) {
      setNotice({ text: t("app.take.wave_closed") });
      void refreshTasks();
    } else {
      setNotice({ text: collectionErrorMessage(error, locale) });
    }
  }

  async function run(task: AppTask, releaseCurrent: boolean): Promise<void> {
    setNotice(null);
    setPendingTaskId(task.id);
    try {
      const taken = await mutation.mutateAsync({ task, releaseCurrent });
      setSheet(null);
      haptics.notify("success");
      // Строки маркета в кэше могли остаться от потерянной блокировки (`lock: null`): без обновления
      // список сразу решил бы, что маркет не за оператором, и вернул на «Блокировка истекла».
      await Promise.all([
        refreshTasks(),
        client.refetchQueries({ queryKey: rowKeys.task(taken.id) }),
      ]);
      onTaken(taken);
    } catch (error) {
      handleFailure(error, task);
    } finally {
      setPendingTaskId(null);
    }
  }

  return {
    sheet,
    notice,
    pendingTaskId,
    /** Взять маркет; уже закреплённый за оператором тоже безопасно (повтор идемпотентен). */
    take: (task: AppTask) => run(task, false),
    /** «Освободить и перейти»: тот же `take` с `release_current: true`. */
    confirmSwitch: () => (sheet?.kind === "switch" ? run(sheet.target, true) : Promise.resolve()),
    closeSheet: (kind: TakeSheet["kind"]) =>
      setSheet((current) => (current?.kind === kind ? null : current)),
    clearNotice: () => setNotice(null),
  };
}

export type TakeFlow = ReturnType<typeof useTakeFlow>;
