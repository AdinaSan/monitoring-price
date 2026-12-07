import { useTranslation } from "react-i18next";
import { useResetTemplate } from "@/entities/notification-template";
import type { NotificationTemplate } from "@/shared/api";
import { ConfirmAction } from "@/shared/ui";

interface ResetTemplateConfirmProps {
  /** Шаблон, который сбрасываем; `null` — окно закрыто. */
  template: NotificationTemplate | null;
  onClose: () => void;
}

/** «Вернуть стандартный текст»: подтверждение в окне (десктоп) или шторке (телефон). */
export function ResetTemplateConfirm({ template, onClose }: ResetTemplateConfirmProps) {
  const { t } = useTranslation();
  const reset = useResetTemplate(template?.channel ?? "telegram");
  return (
    <ConfirmAction
      open={template !== null}
      onClose={onClose}
      title={t("notif_templates.reset_title")}
      description={t("notif_templates.reset_text")}
      confirmLabel={t("notif_templates.reset_confirm")}
      destructive
      successMessage={t("notif_templates.reset_done")}
      run={() => (template ? reset.mutateAsync(template.event) : Promise.resolve())}
    />
  );
}
