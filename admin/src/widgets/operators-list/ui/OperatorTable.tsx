import { formatDate } from "@pm/i18n";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OperatorAccessTag, OperatorIdentity } from "@/entities/operator";
import { regionName } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";
import { OperatorRowMenu, type OperatorMenuAction } from "./OperatorRowMenu";

interface OperatorTableProps {
  operators: readonly Operator[];
  onAction: (action: OperatorMenuAction, operator: Operator) => void;
}

/** Таблица операторов для широких экранов (Operators): оператор, регион, язык, доступ, последний вход, действия. */
export function OperatorTable({ operators, onAction }: OperatorTableProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard className="relative">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("operators.col_operator")}</TableHead>
            <TableHead>{t("operators.col_region")}</TableHead>
            <TableHead>{t("operators.col_language")}</TableHead>
            <TableHead>{t("operators.col_access")}</TableHead>
            <TableHead>{t("operators.col_last_login")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("operators.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {operators.map((operator) => (
            <TableRow key={operator.id} inactive={operator.status === "disabled"}>
              <TableCell>
                <OperatorIdentity operator={operator} />
              </TableCell>
              <TableCell>{regionName(operator.region, locale)}</TableCell>
              <TableCell>
                {LOCALE_NAMES.find((item) => item.value === operator.language)?.label}
              </TableCell>
              <TableCell>
                <OperatorAccessTag access={operator.access} />
              </TableCell>
              <TableCell numeric>
                {operator.last_login_at
                  ? formatDate(operator.last_login_at, locale, "dateTime")
                  : t("operators.never")}
              </TableCell>
              <TableCell className="text-right">
                <OperatorRowMenu operator={operator} onAction={onAction} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
