import { formatDate } from "@pm/i18n";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OperatorIdentity } from "@/entities/operator";
import { regionsLabel } from "@/entities/region";
import type { OperatorListItem } from "@/shared/api";
import { operatorPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { amount } from "@/shared/lib/format-values";
import { OperatorRowMenu, type OperatorMenuAction } from "./OperatorRowMenu";
import { OperatorState } from "./OperatorState";

interface OperatorTableProps {
  operators: readonly OperatorListItem[];
  onAction: (action: OperatorMenuAction, operator: OperatorListItem) => void;
  compact?: boolean;
}

/**
 * Таблица операторов для широких экранов: оператор (ссылка в профиль), регион, статус — что с ним сейчас,
 * маркеты за сбор, последний вход, действия. Язык и доля предупреждений — в профиле.
 * `compact` — рядом с меню настроек: числа и последний вход только на широком экране.
 */
export function OperatorTable({ operators, onAction, compact = false }: OperatorTableProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const wideOnly = compact ? "max-xl:hidden" : undefined;
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("operators.col_operator")}</TableHead>
            <TableHead>{t("operators.col_region")}</TableHead>
            <TableHead>{t("operators.col_status")}</TableHead>
            <TableHead numeric className={wideOnly}>
              {t("operators.col_markets")}
            </TableHead>
            <TableHead numeric className={wideOnly}>
              {t("operators.col_last_login")}
            </TableHead>
            <TableHead>
              <span className="sr-only">{t("operators.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {operators.map((operator) => (
            <TableRow key={operator.id} inactive={operator.status === "disabled"}>
              <TableCell>
                <Link
                  to={operatorPath(operator.id)}
                  className="block no-underline focus-visible:focus-ring"
                >
                  <OperatorIdentity operator={operator} />
                </Link>
              </TableCell>
              <TableCell>{regionsLabel(operator, t, locale)}</TableCell>
              <TableCell>
                <OperatorState
                  operator={operator}
                  onReissue={(target) => onAction("reissue", target)}
                />
              </TableCell>
              <TableCell numeric className={wideOnly}>
                {amount(operator.activity.markets, locale)}
              </TableCell>
              <TableCell numeric className={wideOnly}>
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
