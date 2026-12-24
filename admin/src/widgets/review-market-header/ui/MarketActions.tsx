import { appIcons, Banner, Button, Icon, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useApproveStore, useSendToApproval } from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewStore } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n/use-locale";

export interface MarketRowsSummary {
  /** Строк без замечаний, которые ещё не приняты. */
  clean: number;
  /** Строк с замечанием, которые офис ещё не разобрал. */
  openRemarks: number;
}

/** Почему маркет ещё нельзя передать на утверждение. */
const SEND_BLOCK_KEYS = {
  not_collected: "review_screen.block_not_collected",
  already_sent: "review_screen.block_already_sent",
  rows_in_rework: "review_screen.block_rows_in_rework",
  rows_need_attention: "review_screen.block_rows_need_attention",
  rows_not_marked: "review_screen.block_rows_not_marked",
} as const;

/** Подсказка утверждающему (в том числе о четырёх глазах). */
const APPROVE_BLOCK_KEYS = {
  four_eyes: "review_screen.approve_four_eyes",
  not_sent: "review_screen.approve_not_sent",
  already_approved: "review_screen.approve_already",
} as const;

interface MarketActionsProps {
  store: ReviewStore;
  summary: MarketRowsSummary | null;
  accepting: boolean;
  onAcceptClean: () => void;
}

/**
 * Главное действие по маркету и подсказка, что дальше: принять строки без замечаний → разобрать
 * замечания → передать на утверждение → утвердить. Правила передачи и «четыре глаза» — серверные.
 */
export function MarketActions({ store, summary, accepting, onAcceptClean }: MarketActionsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const send = useSendToApproval();
  const approve = useApproveStore();
  const fail = (error: unknown) => toast.error(reviewErrorText(error, t, locale));
  const target = { taskId: store.task_id, version: store.version };
  const sent = store.sent_to_approval_at !== null;

  if (store.status === "approved") {
    return (
      <Banner
        variant="info"
        icon={appIcons.success}
        action={
          <span className="flex flex-wrap gap-x-4">
            <Link className="text-body-strong underline" to={ROUTES.export}>
              {t("review_screen.open_export")}
            </Link>
            <Link className="text-body-strong underline" to={ROUTES.indexes}>
              {t("review_screen.open_indexes")}
            </Link>
          </span>
        }
      >
        {t("review_screen.approved_note")}
      </Banner>
    );
  }

  if (sent) {
    const canApprove = hasPermission(me, "review.approve");
    return (
      <div className="flex flex-col gap-3">
        <Banner variant="info">
          {t("review_screen.sent_note", { name: store.sent_to_approval_by?.full_name ?? "" })}
        </Banner>
        {canApprove ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              disabled={store.approve_block !== null}
              loading={approve.isPending}
              onClick={() =>
                approve.mutate(target, {
                  onSuccess: () => toast.success(t("review_screen.approved_done")),
                  onError: fail,
                })
              }
            >
              <Icon icon={appIcons.check} />
              {t("review_screen.approve")}
            </Button>
            {store.approve_block === null ? null : (
              <p className="text-body text-text-secondary">
                {t(APPROVE_BLOCK_KEYS[store.approve_block])}
              </p>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  if (!hasPermission(me, "review.edit") || summary === null) return null;

  const hint = (): string => {
    if (summary.clean > 0) {
      return summary.openRemarks > 0
        ? t("review_screen.hint_then_remarks", { count: summary.openRemarks })
        : t("review_screen.hint_no_remarks");
    }
    if (summary.openRemarks > 0) {
      return t("review_screen.hint_remarks_left", { count: summary.openRemarks });
    }
    if (store.send_block !== null) return t(SEND_BLOCK_KEYS[store.send_block]);
    return hasPermission(me, "review.approve") && store.approve_block === null
      ? t("review_screen.hint_ready_approve")
      : t("review_screen.hint_ready");
  };
  const readyToSend = summary.clean === 0 && summary.openRemarks === 0 && store.send_block === null;
  // Суперадмин утверждает готовый маркет сразу: сервер отдаёт ему `approve_block = null` (Q-62).
  const approveNow =
    readyToSend && hasPermission(me, "review.approve") && store.approve_block === null;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      {summary.clean > 0 ? (
        <Button loading={accepting} onClick={onAcceptClean}>
          <Icon icon={appIcons.check} />
          {t("review_screen.accept_clean", { count: summary.clean })}
        </Button>
      ) : null}
      {approveNow ? (
        <Button
          loading={approve.isPending}
          onClick={() =>
            approve.mutate(target, {
              onSuccess: () => toast.success(t("review_screen.approved_done")),
              onError: fail,
            })
          }
        >
          <Icon icon={appIcons.check} />
          {t("review_screen.approve_market")}
        </Button>
      ) : null}
      {readyToSend && !approveNow ? (
        <Button
          loading={send.isPending}
          onClick={() =>
            send.mutate(target, {
              onSuccess: () => toast.success(t("review_screen.sent_done")),
              onError: fail,
            })
          }
        >
          {t("review_screen.send_to_approval")}
        </Button>
      ) : null}
      <p className="text-body text-text-secondary">{hint()}</p>
    </div>
  );
}
