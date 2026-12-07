import { useEffect, useId, useSyncExternalStore } from "react";
import { unsavedChangesStore } from "./store";

/**
 * Форма сообщает о несохранённых изменениях: `useUnsavedChanges(form.formState.isDirty)`.
 * Пока флаг истинен, Telegram спрашивает подтверждение при закрытии Mini App (см. `app/telegram`).
 * При размонтировании формы отметка снимается.
 */
export function useUnsavedChanges(isDirty: boolean): void {
  const owner = useId();
  useEffect(() => {
    unsavedChangesStore.set(owner, isDirty);
    return () => {
      unsavedChangesStore.set(owner, false);
    };
  }, [owner, isDirty]);
}

/** Есть ли в приложении формы с несохранёнными изменениями. */
export function useHasUnsavedChanges(): boolean {
  return useSyncExternalStore(unsavedChangesStore.subscribe, unsavedChangesStore.hasAny);
}
