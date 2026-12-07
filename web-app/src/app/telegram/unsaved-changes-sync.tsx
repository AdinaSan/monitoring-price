import { useEffect } from "react";
import { setClosingConfirmation } from "@/shared/lib/telegram";
import { useHasUnsavedChanges } from "@/shared/lib/unsaved-changes";

/** Включает подтверждение закрытия Mini App, пока любая форма сообщает о несохранённых изменениях. */
export function UnsavedChangesSync() {
  const hasUnsaved = useHasUnsavedChanges();

  useEffect(() => {
    setClosingConfirmation(hasUnsaved);
    return () => {
      setClosingConfirmation(false);
    };
  }, [hasUnsaved]);

  return null;
}
