import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { OperatorAccess } from "@/shared/api";
import { ACCESS_TAG } from "../model/operator-labels";

/**
 * Тег колонки «Доступ»: привязан · ожидает активации · приглашения нет · отвязан.
 * Короткий — в одну строку: в сжатой колонке таблицы (1024 px) он иначе ломался на три.
 */
export function OperatorAccessTag({ access }: { access: OperatorAccess }) {
  const { t } = useTranslation();
  return (
    <StatusTag status={ACCESS_TAG[access]} className="whitespace-nowrap">
      {t(`operator_access.${access}`)}
    </StatusTag>
  );
}
