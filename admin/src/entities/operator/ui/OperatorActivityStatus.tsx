import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OperatorListItem } from "@/shared/api";

/**
 * «Статус» в списке: «В маркете · Сеть · Маркет» (под блокировкой), «Не в сети» или «Неактивен» (отвязан).
 * Данные — `OperatorListItem.activity.current_market` (BE-5.13).
 */
export function OperatorActivityStatus({ operator }: { operator: OperatorListItem }) {
  const { t } = useTranslation();
  const current = operator.activity.current_market;
  if (operator.status === "disabled") {
    return <span className="text-text-secondary">{t("operators.status_inactive")}</span>;
  }
  if (!current) return <span className="text-text-secondary">{t("operators.status_offline")}</span>;
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <StatusTag status="in-progress">{t("operators.status_in_market")}</StatusTag>
      <span className="text-label break-words text-text-secondary">
        {current.store.chain_name} · {current.store.name} · {current.basket.code}
      </span>
    </span>
  );
}
