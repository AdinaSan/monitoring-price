import { Banner, ConfirmSheet, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  mapOperatorError,
  OperatorIdentity,
  useReissueInvitation,
  useRestoreOperatorAccess,
  useRevokeInvitation,
  useRevokeOperatorAccess,
  type OperatorAction,
} from "@/entities/operator";
import type { Operator, OperatorWithInvitation } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

interface OperatorActionConfirmProps {
  operator: Operator;
  action: OperatorAction;
  onClose: () => void;
  /** Действие выдало новую ссылку (перевыпуск, восстановление): родитель показывает её один раз. */
  onIssued: (issued: OperatorWithInvitation) => void;
}

/**
 * Подтверждение действия над доступом оператора: перевыпуск и отзыв ссылки, отвязка Telegram, восстановление.
 * Отвязка объясняет последствия (сеансы завершаются, маркет освобождается, данные остаются).
 * Ошибка (`OPERATOR_STATE_CONFLICT`, 403, сеть) остаётся в окне: причина видна, повторить или закрыть.
 */
export function OperatorActionConfirm({
  operator,
  action,
  onClose,
  onIssued,
}: OperatorActionConfirmProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const reissue = useReissueInvitation();
  const revokeLink = useRevokeInvitation();
  const unlink = useRevokeOperatorAccess();
  const restore = useRestoreOperatorAccess();
  const [error, setError] = useState<string | null>(null);
  const name = operator.full_name;

  const run = async () => {
    switch (action) {
      case "reissue":
        onIssued(await reissue.mutateAsync(operator.id));
        break;
      case "restore":
        onIssued(await restore.mutateAsync(operator.id));
        break;
      case "revoke_link":
        await revokeLink.mutateAsync(operator.id);
        toast.success(t("operators.revoke_link_done", { name }));
        break;
      case "unlink":
        await unlink.mutateAsync(operator.id);
        toast.success(t("operators.unlink_done", { name }));
        break;
    }
  };

  const handleConfirm = async () => {
    setError(null);
    try {
      await run();
    } catch (failure) {
      setError(mapOperatorError(failure, t, locale).root);
      throw failure; // окно остаётся открытым
    }
  };

  return (
    <ConfirmSheet
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      variant={action === "unlink" ? "destructive" : "default"}
      title={t(`operators.${action}_title`)}
      description={t(`operators.${action}_text`, { name })}
      confirmLabel={t(`operators.${action}_confirm`)}
      cancelLabel={t("actions.cancel")}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-3">
        <OperatorIdentity operator={operator} />
        {error ? <Banner variant="error">{error}</Banner> : null}
      </div>
    </ConfirmSheet>
  );
}
