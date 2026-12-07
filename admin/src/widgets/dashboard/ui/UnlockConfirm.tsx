import { Banner, ConfirmSheet, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUnlockTask } from "@/entities/dashboard";
import { describeError, type DashboardLiveLock } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface UnlockConfirmProps {
  lock: DashboardLiveLock;
  onClose: () => void;
}

/**
 * Подтверждение «Снять блокировку»: данные оператора сохраняются, маркет освобождается.
 * Ошибка (403 чужой регион, сеть) остаётся в окне; повтор безопасен — блокировка уже снята → 204.
 */
export function UnlockConfirm({ lock, onClose }: UnlockConfirmProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const unlock = useUnlockTask();
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    try {
      await unlock.mutateAsync(lock.task_id);
      toast.success(t("dashboard_screen.unlock_done", { store: lock.store.name }));
    } catch (failure) {
      setError(describeError(failure, locale));
      throw failure;
    }
  };

  return (
    <ConfirmSheet
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      variant="destructive"
      title={t("dashboard_screen.unlock_title")}
      description={t("dashboard_screen.unlock_text", {
        operator: lock.operator.full_name,
        store: lock.store.name,
      })}
      confirmLabel={t("dashboard_screen.unlock")}
      cancelLabel={t("actions.cancel")}
      onConfirm={run}
    >
      {error ? <Banner variant="error">{error}</Banner> : null}
    </ConfirmSheet>
  );
}
