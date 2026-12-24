import { formatNumber } from "@pm/i18n";
import { Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { hasPermission, useSession } from "@/entities/session";
import type { DashboardNow } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { collectedTotals } from "../model/deadline";
import { ActionTile } from "./ActionTile";

const SEPARATOR = " · ";

function ApproveTile({ now }: { now: DashboardNow }) {
  const { t } = useTranslation();
  const { tasks, first } = now.to_approve;
  return (
    <ActionTile
      primary
      title={t("dashboard_screen.tile_approve")}
      value={tasks}
      text={t(
        tasks > 0 ? "dashboard_screen.tile_approve_text" : "dashboard_screen.tile_approve_none",
      )}
      action={{ label: t("dashboard_screen.tile_approve_action"), target: first }}
    />
  );
}

function ReviewTile({ now, canApprove }: { now: DashboardNow; canApprove: boolean }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { to_review: review, to_approve: approve } = now;
  const none =
    collectedTotals(now).collected > 0
      ? t("dashboard_screen.tile_review_none")
      : t("dashboard_screen.tile_nothing_collected");
  return (
    <ActionTile
      primary
      title={t("dashboard_screen.tile_review")}
      value={review.tasks}
      text={review.tasks > 0 ? t("dashboard_screen.tile_review_text") : none}
      action={{ label: t("dashboard_screen.tile_review_action"), target: review.first }}
      extra={
        canApprove && approve.first ? (
          <Button asChild variant="link" className="self-start">
            <Link to={reviewPath(approve.first.wave_id, approve.first.task_id)}>
              {t("dashboard_screen.tile_approve_also", {
                number: formatNumber(approve.tasks, locale),
              })}
            </Link>
          </Button>
        ) : null
      }
    />
  );
}

function AttentionTile({ now }: { now: DashboardNow }) {
  const { t } = useTranslation();
  const { rows, first } = now.attention;
  const none =
    collectedTotals(now).collected > 0
      ? t("dashboard_screen.tile_attention_none")
      : t("dashboard_screen.tile_nothing_collected");
  return (
    <ActionTile
      title={t("dashboard_screen.attention_title")}
      value={rows}
      text={rows > 0 ? t("dashboard_screen.tile_attention_text") : none}
      action={{ label: t("dashboard_screen.tile_attention_action"), target: first }}
    />
  );
}

function CollectingTile({ now }: { now: DashboardNow }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { collecting } = now;
  const number = (value: number) => ({ number: formatNumber(value, locale) });
  const details = [
    t("dashboard_screen.tile_not_started", number(collecting.not_started)),
    ...(collecting.due_today > 0
      ? [t("dashboard_screen.tile_due_today", number(collecting.due_today))]
      : []),
    ...(collecting.overdue > 0
      ? [t("dashboard_screen.tile_overdue", number(collecting.overdue))]
      : []),
  ].join(SEPARATOR);
  const busy = collecting.tasks > 0;
  return (
    <ActionTile
      title={t("dashboard_screen.tile_collecting")}
      value={collecting.tasks}
      text={t(
        busy ? "dashboard_screen.tile_collecting_text" : "dashboard_screen.tile_collecting_none",
      )}
      extra={busy ? <p className="text-body-strong">{details}</p> : null}
      action={{
        label: t(
          collecting.not_started > 0
            ? "dashboard_screen.tile_collecting_who"
            : "dashboard_screen.tile_attention_action",
        ),
        target: collecting.first,
      }}
    />
  );
}

/**
 * Три плитки «Что нужно сделать сегодня». Первая зависит от прав: с `review.edit` — «Ждут проверки»
 * (и строка «Ждут утверждения», если есть `review.approve`), только с `review.approve` — «Ждут утверждения».
 */
export function TodayTiles({ now }: { now: DashboardNow }) {
  const session = useSession();
  const canApprove = hasPermission(session, "review.approve");
  const canReview = hasPermission(session, "review.edit");
  return (
    <div className="grid gap-4 md:grid-cols-3 md:gap-6">
      {canApprove && !canReview ? (
        <ApproveTile now={now} />
      ) : (
        <ReviewTile now={now} canApprove={canApprove} />
      )}
      <AttentionTile now={now} />
      <CollectingTile now={now} />
    </div>
  );
}
