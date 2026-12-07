import { ConfirmSheet, toast } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface ConfirmActionProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Само действие; текст успеха показывается тостом. */
  run: () => Promise<unknown>;
  /** Текст тоста; функция получает результат `run` (например, исход удаления). */
  successMessage: string | ((result: unknown) => string);
  children?: ReactNode;
}

/**
 * Подтверждение действия над записью справочника: ConfirmSheet (диалог / шторка) + тост успеха;
 * при ошибке сервера окно остаётся открытым, а сообщение сервера на языке интерфейса — в тосте.
 */
export function ConfirmAction({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  destructive = false,
  run,
  successMessage,
  children,
}: ConfirmActionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const confirm = async () => {
    let result: unknown;
    try {
      result = await run();
    } catch (error) {
      toast.error(describeError(error, locale));
      throw error;
    }
    toast.success(typeof successMessage === "string" ? successMessage : successMessage(result));
  };
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={t("actions.cancel")}
      variant={destructive ? "destructive" : "default"}
      onConfirm={confirm}
    >
      {children}
    </ConfirmSheet>
  );
}
