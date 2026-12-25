import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OperatorActivityStatus, useCanManageOperators } from "@/entities/operator";
import type { OperatorListItem } from "@/shared/api";

interface OperatorStateProps {
  operator: OperatorListItem;
  /** Выдать новую ссылку тому, кто ещё не подключился к боту. */
  onReissue: (operator: OperatorListItem) => void;
}

/**
 * Что с оператором сейчас и следующий шаг: у того, кто ещё не подключился к боту, рядом —
 * «Перевыпустить ссылку», чтобы не искать её в меню «⋯».
 */
export function OperatorState({ operator, onReissue }: OperatorStateProps) {
  const { t } = useTranslation();
  const canManage = useCanManageOperators();
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <OperatorActivityStatus operator={operator} />
      {canManage && operator.status === "invited" ? (
        <Button variant="link" onClick={() => onReissue(operator)}>
          {t("operators.action_reissue")}
        </Button>
      ) : null}
    </span>
  );
}
