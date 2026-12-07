import { formatDate } from "@pm/i18n";
import { Card } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OperatorAccessTag, OperatorIdentity } from "@/entities/operator";
import { regionName } from "@/entities/region";
import type { Operator } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { OperatorRowMenu, type OperatorMenuAction } from "./OperatorRowMenu";

interface OperatorCardsProps {
  operators: readonly Operator[];
  onAction: (action: OperatorMenuAction, operator: Operator) => void;
}

/** Карточки операторов для телефона вместо таблицы (design-review-S0, П-3); действия — шторкой «⋯». */
export function OperatorCards({ operators, onAction }: OperatorCardsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {operators.map((operator) => (
        <li key={operator.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <OperatorIdentity operator={operator} />
              </div>
              <OperatorRowMenu operator={operator} onAction={onAction} />
            </div>
            <div className="flex flex-wrap gap-2">
              <OperatorAccessTag access={operator.access} />
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
              <dt className="text-text-secondary">{t("operators.col_region")}</dt>
              <dd className="break-words">{regionName(operator.region, locale)}</dd>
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
