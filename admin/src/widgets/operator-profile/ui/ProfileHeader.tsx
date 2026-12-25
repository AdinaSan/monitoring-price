import { appIcons, Avatar, Button, Icon, StatusTag } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  formatPhone,
  OperatorAccessTag,
  useCanManageOperators,
  useOperatorMarkets,
} from "@/entities/operator";
import { regionsLabel } from "@/entities/region";
import { useOperatorsPath } from "@/entities/session";
import { EditOperatorDialog } from "@/features/edit-operator";
import type { Operator } from "@/shared/api";
import { LOCALE_NAMES } from "@/shared/config/locales";
import { useLocale } from "@/shared/i18n";
import { dateTime, shortDate } from "@/shared/lib/format-values";
import { MetaParts, PageTitle } from "@/shared/ui";

/** Что с оператором сейчас: не подключён к боту — тег доступа; подключён — «В маркете · где» или «Не в сети». */
function StateNow({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const { data } = useOperatorMarkets(operator.id);
  if (operator.access !== "linked") return <OperatorAccessTag access={operator.access} />;
  const current = data?.current_market;
  if (!current) {
    return (
      <span className="text-body text-text-secondary">
        {data ? t("operators.status_offline") : "…"}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StatusTag status="in-progress">{t("operators.status_in_market")}</StatusTag>
      <span className="text-body break-words">
        {current.store.chain_name} · {current.store.name} · {current.basket.code}
      </span>
    </span>
  );
}

/**
 * Шапка профиля: «назад к операторам», аватар, ФИО и всё, что о нём знаем, — регион, телефон, язык,
 * что с ним сейчас, последний вход и дата добавления; «Изменить» — у того, кто управляет операторами.
 */
export function ProfileHeader({ operator }: { operator: Operator }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const canManage = useCanManageOperators();
  const operatorsPath = useOperatorsPath();
  const [editing, setEditing] = useState(false);
  const language = LOCALE_NAMES.find((item) => item.value === operator.language)?.label;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button asChild variant="ghost" size="icon" shape="pill">
          <Link
            to={operatorsPath}
            aria-label={t("operator_profile.back")}
            title={t("operator_profile.back")}
          >
            <Icon icon={appIcons.back} />
          </Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-start gap-4 md:gap-6">
        <Avatar name={operator.full_name} size="lg" inactive={operator.status === "disabled"} />
        <div className="flex min-w-0 flex-1 basis-64 flex-col items-start gap-2">
          <PageTitle size="sub">{operator.full_name}</PageTitle>
          <p className="text-body">
            <MetaParts
              parts={[
                regionsLabel(operator, t, locale),
                <span key="phone" className="whitespace-nowrap tnum">
                  {formatPhone(operator.phone)}
                </span>,
                language ?? operator.language,
              ]}
            />
          </p>
          <StateNow operator={operator} />
          <p className="text-label text-text-secondary">
            <MetaParts
              parts={[
                operator.last_login_at
                  ? t("operator_profile.last_login", {
                      date: dateTime(operator.last_login_at, locale),
                    })
                  : t("operators.never"),
                t("operator_profile.added", { date: shortDate(operator.created_at, locale) }),
              ]}
            />
          </p>
        </div>
        {canManage ? (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Icon icon={appIcons.edit} />
            {t("operators.action_edit")}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <EditOperatorDialog operator={operator} onClose={() => setEditing(false)} />
      ) : null}
    </div>
  );
}
