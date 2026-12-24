import { marketStatusLabelKey } from "@pm/i18n";
import { Button, StatusTag, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { MARKET_TAG, useApproveStore, useSendToApproval } from "@/entities/review";
import { hasPermission, useSession } from "@/entities/session";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewStore } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { MetaParts } from "@/shared/ui";

/** Текст причины, почему передать нельзя. */
const SEND_BLOCK_KEYS = {
  not_collected: "review_screen.block_not_collected",
  already_sent: "review_screen.block_already_sent",
  rows_not_marked: "review_screen.block_rows_not_marked",
  rows_in_rework: "review_screen.block_rows_in_rework",
  rows_need_attention: "review_screen.block_rows_need_attention",
} as const;

/** Подсказка утверждающему (в том числе о четырёх глазах). */
const APPROVE_BLOCK_KEYS = {
  four_eyes: "review_screen.approve_four_eyes",
  not_sent: "review_screen.approve_not_sent",
  already_approved: "review_screen.approve_already",
} as const;

/** Шапка маркета (макеты Review, ReviewApprove): статус, оператор, передача на утверждение, утверждение. */
interface MarketHeaderProps {
  store: ReviewStore;
  /** Сбор маркета: «KVI · 28–30 дек». */
  collection: string;
}

export function MarketHeader({ store, collection }: MarketHeaderProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const me = useSession();
  const send = useSendToApproval();
  const approve = useApproveStore();
  const canEdit = hasPermission(me, "review.edit");
  const canApprove = hasPermission(me, "review.approve");
  const fail = (error: unknown) => toast.error(reviewErrorText(error, t, locale));
  const target = { taskId: store.task_id, version: store.version };
  const sentBy = store.sent_to_approval_by?.full_name ?? "";

  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusTag status={MARKET_TAG[store.status]}>
          {t(marketStatusLabelKey(store.status))}
        </StatusTag>
        {store.sent_to_approval_at !== null && store.status !== "approved" ? (
          <StatusTag status="in-progress">{t("review_screen.waiting", { name: sentBy })}</StatusTag>
        ) : null}
      </div>
      <h2 className="text-section-title break-words">
        {store.store.chain_name} · {store.store.name}
      </h2>
      <p className="text-body text-text-secondary">
        <MetaParts
          parts={[
            collection,
            store.operator?.full_name ?? t("review_screen.free_market"),
            t("review_screen.rows_checked", {
              done: store.rows.office_checked,
              total: store.rows.total,
            }),
          ]}
        />
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {canEdit && store.sent_to_approval_at === null ? (
          <Button
            disabled={store.send_block !== null}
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
        {canApprove && store.status !== "approved" && store.sent_to_approval_at !== null ? (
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
            {t("review_screen.approve")}
          </Button>
        ) : null}
      </div>
      {canEdit && store.sent_to_approval_at === null && store.send_block !== null ? (
        <p className="text-label text-text-secondary">{t(SEND_BLOCK_KEYS[store.send_block])}</p>
      ) : null}
      {canApprove && store.sent_to_approval_at !== null && store.status !== "approved" ? (
        <p className="text-label text-text-secondary">
          {store.approve_block === null
            ? t("review_screen.approve_note", { name: sentBy })
            : t(APPROVE_BLOCK_KEYS[store.approve_block])}
        </p>
      ) : null}
    </div>
  );
}
