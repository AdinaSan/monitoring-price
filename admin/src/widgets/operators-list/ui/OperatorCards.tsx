import { formatDate } from "@pm/i18n";
import { Card } from "@pm/ui";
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

interface OperatorCardsProps {
  operators: readonly OperatorListItem[];
  onAction: (action: OperatorMenuAction, operator: OperatorListItem) => void;
}

/** Карточки операторов для телефона вместо таблицы: кто, что с ним сейчас, регион, маркеты и вход; действия — «⋯». */
export function OperatorCards({ operators, onAction }: OperatorCardsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {operators.map((operator) => (
        <li key={operator.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start gap-2">
              <Link
                to={operatorPath(operator.id)}
                className="min-w-0 flex-1 no-underline focus-visible:focus-ring"
              >
                <OperatorIdentity operator={operator} />
              </Link>
              <OperatorRowMenu operator={operator} onAction={onAction} />
            </div>
            <OperatorState
              operator={operator}
              onReissue={(target) => onAction("reissue", target)}
            />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
              <dt className="text-text-secondary">{t("operators.col_region")}</dt>
              <dd className="break-words">{regionsLabel(operator, t, locale)}</dd>
              <dt className="text-text-secondary">{t("operators.col_markets")}</dt>
              <dd className="tnum">{amount(operator.activity.markets, locale)}</dd>
              <dt className="text-text-secondary">{t("operators.col_last_login")}</dt>
              <dd>
                {operator.last_login_at
                  ? formatDate(operator.last_login_at, locale, "dateTime")
                  : t("operators.never")}
              </dd>
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );
}
