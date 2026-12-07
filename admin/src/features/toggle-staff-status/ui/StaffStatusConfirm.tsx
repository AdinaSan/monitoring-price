import { Banner, ConfirmSheet, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StaffIdentity, useUpdateStaff, mapStaffError } from "@/entities/office-user";
import type { OfficeUser } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface StaffStatusConfirmProps {
  user: OfficeUser;
  onClose: () => void;
}

/**
 * Отключить или включить доступ сотрудника с подтверждением. Отключение мягкое: вход закрыт, сеансы завершены,
 * данные сохранены. Последнего суперадмина сервер не даст отключить (`LAST_SUPERADMIN`) — причина остаётся в окне.
 */
export function StaffStatusConfirm({ user, onClose }: StaffStatusConfirmProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateStaff();
  const [error, setError] = useState<string | null>(null);
  const disabling = user.status === "active";

  const handleConfirm = async () => {
    setError(null);
    try {
      await update.mutateAsync({
        id: user.id,
        body: { status: disabling ? "disabled" : "active" },
      });
      toast.success(
        t(disabling ? "staff.disabled_done" : "staff.enabled_done", { name: user.full_name }),
      );
    } catch (failure) {
      setError(mapStaffError(failure, t, locale).root);
      throw failure; // окно остаётся открытым: причина видна, можно закрыть
    }
  };

  return (
    <ConfirmSheet
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      variant={disabling ? "destructive" : "default"}
      title={t(disabling ? "staff.disable_title" : "staff.enable_title")}
      description={t(disabling ? "staff.disable_text" : "staff.enable_text")}
      confirmLabel={t(disabling ? "staff.disable_confirm" : "staff.enable_confirm")}
      cancelLabel={t("actions.cancel")}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-3">
        <StaffIdentity user={user} />
        {error ? <Banner variant="error">{error}</Banner> : null}
      </div>
    </ConfirmSheet>
  );
}
