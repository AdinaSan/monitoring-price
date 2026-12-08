import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { ScanHandoff } from "@/entities/scan";
import { useSaveRow } from "@/entities/sku";
import { hasCollectionCode, readErrorDetails } from "@/shared/api/collection";
import {
  COLLECTION_ERROR,
  versionConflictDetailsSchema,
  type AppRow,
} from "@/shared/api/contracts/collection";
import { AUTOSAVE_DEBOUNCE_MS } from "@/shared/config/constants";
import { createIdempotencyKey } from "@/shared/lib/idempotency";
import { useUnsavedChanges } from "@/shared/lib/unsaved-changes";
import { applyServerErrors } from "./map-server-errors";
import { draftSignature, formToDraft, rowToDraft, rowToFormValues } from "./row-form-mapping";
import { rowFormSchema, type RowFormValues } from "./row-form-schema";
import { isScanPrefilled, withScanPrefill } from "./scan-prefill";

/** `invalid` — ввод с ошибкой, ничего не сохранено (ошибка видна у поля). */
/** `queued` — нет связи, правка сохранена на телефоне и уйдёт сама. */
export type SaveStatus = "idle" | "saving" | "saved" | "queued" | "error" | "conflict" | "invalid";

type SaveResult = "saved" | "invalid" | "failed";

export interface UseRowEditorParams {
  row: AppRow;
  taskId: string;
  /** Маркет — базар: цену можно внести диапазоном мин–макс (WA-4.02). */
  isBazaar: boolean;
  /** `TASK_NOT_LOCKED_BY_YOU`: маркет уже не за оператором — экран ведёт на «Блокировка истекла». */
  onLockLost: () => void;
  /** Карточка открыта из сканера: режим «Аналог» и поля аналога (WA-7.02). */
  scan?: ScanHandoff | null;
}

/**
 * Редактор строки с автосохранением (ТЗ §4): форма (react-hook-form + zod), сохранение через
 * `PATCH /app/rows/{id}` после паузы ввода, по уходу из поля, по «Нет в наличии» и при «Следующий SKU».
 * Сохранения идут по очереди (версия строки обновляется между ними), у каждого изменения свой `Idempotency-Key`.
 * Пока ввод не сохранён, Telegram спрашивает подтверждение при закрытии Mini App.
 */
export function useRowEditor({
  row,
  taskId,
  isBazaar,
  onLockLost,
  scan = null,
}: UseRowEditorParams) {
  const save = useSaveRow(taskId);
  const form = useForm<RowFormValues>({
    resolver: zodResolver(rowFormSchema),
    defaultValues: withScanPrefill(rowToFormValues(row, isBazaar), row, scan),
    mode: "onBlur",
  });
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [scheduled, setScheduled] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persisted = useRef(draftSignature(rowToDraft(row, isBazaar)));
  const queue = useRef<Promise<SaveResult>>(Promise.resolve("saved"));
  // Форма из сканера уже отличается от строки: «Следующий SKU» проверит и сохранит её.
  const edited = useRef(isScanPrefilled(row, scan));

  function handleFailure(error: unknown): SaveResult {
    if (hasCollectionCode(error, COLLECTION_ERROR.ROW_VERSION_CONFLICT)) {
      const fresh = readErrorDetails(error, versionConflictDetailsSchema)?.row;
      if (fresh) {
        form.reset(rowToFormValues(fresh, isBazaar));
        persisted.current = draftSignature(rowToDraft(fresh, isBazaar));
      }
      setStatus("conflict");
    } else if (hasCollectionCode(error, COLLECTION_ERROR.TASK_NOT_LOCKED_BY_YOU)) {
      onLockLost();
    } else if (hasCollectionCode(error, COLLECTION_ERROR.VALIDATION_FAILED)) {
      setStatus(applyServerErrors(error, form) ? "idle" : "error");
      return "invalid";
    } else {
      setStatus("error");
    }
    return "failed";
  }

  async function runSave(showErrors: boolean): Promise<SaveResult> {
    if (!row.editable) return "saved";
    const parsed = rowFormSchema.safeParse(form.getValues());
    if (!parsed.success) {
      // Ввод не сохранён: при уходе из поля сразу показываем, что исправить, а не «Сохранено».
      if (showErrors) {
        void form.trigger();
        setStatus("invalid");
      }
      return "invalid";
    }
    const draft = formToDraft(parsed.data);
    const signature = draftSignature(draft);
    if (draft === null || signature === persisted.current) return "saved";
    setStatus("saving");
    try {
      const result = await save.mutateAsync({
        rowId: row.id,
        draft,
        idempotencyKey: createIdempotencyKey(),
      });
      persisted.current = signature;
      setStatus(result.queued ? "queued" : "saved");
      return "saved";
    } catch (error) {
      return handleFailure(error);
    }
  }

  function clearTimer(): void {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setScheduled(false);
  }

  /** `showErrors` — показать ошибки ввода (уход из поля); пауза ввода сохраняет молча. */
  function flush(showErrors = true): Promise<SaveResult> {
    clearTimer();
    queue.current = queue.current.then(() => runSave(showErrors));
    return queue.current;
  }

  function schedule(): void {
    edited.current = true;
    if (timer.current) clearTimeout(timer.current);
    setScheduled(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setScheduled(false);
      void latest.current.flush(false);
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** Таймеры и подписки живут дольше одного рендера, поэтому берут свежие функции из ref. */
  const latest = useRef({ flush, schedule });
  useEffect(() => {
    latest.current = { flush, schedule };
  });

  useEffect(() => {
    // `subscribe` вместо `watch`: подписка без перерисовки, совместима с React Compiler.
    return form.subscribe({
      formState: { values: true },
      callback: (data) => {
        if (data.type === "change") latest.current.schedule();
      },
    });
  }, [form]);

  // Сворачивание Mini App и уход с экрана сохраняют то, что ждало паузы ввода.
  useEffect(() => {
    const flushPending = () => {
      if (timer.current) void latest.current.flush(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      flushPending();
    };
  }, []);

  useUnsavedChanges(scheduled || status === "saving" || status === "error" || status === "invalid");

  return {
    form,
    status,
    readOnly: !row.editable,
    isBazaar,
    /** Сохранить сейчас (уход из поля, «Нет в наличии», «Повторить»). */
    flush: () => void flush(),
    /**
     * «Следующий SKU»: дожидается сохранения. `true` — можно уходить (сохранено, ничего не менялось
     * или строка только для чтения); `false` — ошибка ввода или сервера, оператор остаётся на карточке.
     */
    commit: async (): Promise<boolean> => {
      if (!edited.current || !row.editable) return true;
      const result = await flush();
      if (result === "invalid") await form.trigger();
      return result === "saved";
    },
    dismissConflict: () => setStatus("idle"),
  };
}

export type RowEditor = ReturnType<typeof useRowEditor>;
