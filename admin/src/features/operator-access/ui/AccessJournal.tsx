import { formatDate } from "@pm/i18n";
import { Button, Skeleton, StatusTag } from "@pm/ui";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperatorAccessEvents } from "@/entities/operator";
import type { AccessEvent } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { MetaParts, QueryErrorState } from "@/shared/ui";
import { formatPhone } from "@/entities/operator";

const JOURNAL_PAGE_SIZE = 20;
/** Сколько последних записей видно сразу; остальные — по «Показать все записи». */
const JOURNAL_PREVIEW = 5;
/** События-отказы: помечаются тегом «Отказ» (макет OperatorProfile). */
const FAILURE_EVENTS: readonly AccessEvent["event"][] = [
  "phone_mismatch",
  "invite_rejected",
  "stranger_rejected",
];

function eventMeta(event: AccessEvent, t: TFunction): string[] {
  const parts: string[] = [event.actor ? event.actor.full_name : t("operators.actor_system")];
  if (event.phone) parts.push(formatPhone(event.phone));
  return parts;
}

/**
 * Журнал доступа оператора (`/access-events`): приглашения, активация, «номер не совпал», отвязка; новые сверху.
 * Сразу видны последние пять записей, остальные раскрываются.
 */
export function AccessJournal({ operatorId }: { operatorId: string }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [expanded, setExpanded] = useState(false);
  const { data, error, isPending, refetch } = useOperatorAccessEvents(operatorId, {
    page: 1,
    page_size: JOURNAL_PAGE_SIZE,
  });

  if (isPending) return <Skeleton className="h-24" />;
  if (error) return <QueryErrorState error={error} onRetry={() => void refetch()} />;
  if (data.items.length === 0) {
    return <p className="text-body text-text-secondary">{t("operators.journal_empty")}</p>;
  }
  const shown = expanded ? data.items : data.items.slice(0, JOURNAL_PREVIEW);
  return (
    <div className="flex flex-col items-start gap-3">
      <ol className="flex flex-col gap-3">
        {shown.map((event) => (
          <li key={event.id} className="flex flex-col gap-0.5">
            <span className="text-body-strong flex flex-wrap items-center gap-2">
              {t(`operator_events.${event.event}`)}
              {FAILURE_EVENTS.includes(event.event) ? (
                <StatusTag status="error">{t("operators.failed")}</StatusTag>
              ) : null}
            </span>
            <span className="text-label text-text-secondary">
              <MetaParts
                parts={[formatDate(event.created_at, locale, "dateTime"), ...eventMeta(event, t)]}
              />
            </span>
          </li>
        ))}
      </ol>
      {data.items.length > JOURNAL_PREVIEW ? (
        <Button variant="link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded
            ? t("operators.journal_less")
            : t("operators.journal_all", { n: data.items.length })}
        </Button>
      ) : null}
    </div>
  );
}
