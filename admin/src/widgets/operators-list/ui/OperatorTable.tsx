import { formatDate } from "@pm/i18n";
import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OperatorAccessTag, OperatorActivityStatus, OperatorIdentity } from "@/entities/operator";
import { regionsLabel } from "@/entities/region";
import type { OperatorListItem } from "@/shared/api";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { operatorPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { amount, percent } from "@/shared/lib/format-values";
import { OperatorRowMenu, type OperatorMenuAction } from "./OperatorRowMenu";

interface OperatorTableProps {
  operators: readonly OperatorListItem[];
  onAction: (action: OperatorMenuAction, operator: OperatorListItem) => void;
  compact?: boolean;
}

/**
 * Таблица операторов для широких экранов (Operators): оператор (ссылка в профиль), регион, язык, доступ, статус
 * («В маркете» / «Не в сети»), маркеты за волну, доля предупреждений, последний вход, действия.
 * `compact` — без показателей работы: рядом с меню настроек все колонки не помещаются; язык и
 * последний вход — только на широком экране.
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
            <TableHead className={wideOnly}>{t("operators.col_language")}</TableHead>
            <TableHead>{t("operators.col_access")}</TableHead>
            {compact ? null : (
              <>
                <TableHead>{t("operators.col_status")}</TableHead>
                <TableHead numeric>{t("operators.col_markets")}</TableHead>
                <TableHead numeric>{t("operators.col_warnings")}</TableHead>
              </>
            )}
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
              <TableCell className={wideOnly}>
                {LOCALE_NAMES.find((item) => item.value === operator.language)?.label}
              </TableCell>
              <TableCell>
                <OperatorAccessTag access={operator.access} />
              </TableCell>
              {compact ? null : (
                <>
                  <TableCell>
                    <OperatorActivityStatus operator={operator} />
                  </TableCell>
                  <TableCell numeric>{amount(operator.activity.markets, locale)}</TableCell>
                  <TableCell numeric>
                    {percent(operator.activity.warning_share_percent, locale)}
                  </TableCell>
                </>
              )}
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
