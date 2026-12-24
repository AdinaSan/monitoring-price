import { appIcons, Button, Icon, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useApproveStore, useSendToApproval, type ReviewOutcome } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewStore } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";

interface FinalButtonProps {
  store: ReviewStore;
  outcome: ReviewOutcome;
  /** Открыть следующий маркет с работой; null — такого нет. */
  onNextMarket: (() => void) | null;
}

/** Состояния, в которых с маркетом больше делать нечего: пора к следующему. */
const FINISHED: ReadonlySet<ReviewOutcome["kind"]> = new Set([
  "approved",
  "sent",
  "four_eyes",
  "not_collected",
]);

/** Одна кнопка шага «Итог»: передать, утвердить или открыть следующий маркет; нельзя — кнопки нет. */
export function FinalButton({ store, outcome, onNextMarket }: FinalButtonProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const send = useSendToApproval();
  const approve = useApproveStore();
  const target = { taskId: store.task_id, version: store.version };
  const onError = (error: unknown) => toast.error(reviewErrorText(error, t, locale));

  if (outcome.kind === "approve") {
    return (
      <Button
        loading={approve.isPending}
        onClick={() =>
          approve.mutate(target, {
            onSuccess: () => toast.success(t("review_screen.approved_done")),
            onError,
          })
        }
      >
        <Icon icon={appIcons.check} />
        {t("review_screen.approve_market")}
      </Button>
    );
  }
  if (outcome.kind === "send") {
    return (
      <Button
        loading={send.isPending}
        onClick={() =>
          send.mutate(target, {
            onSuccess: () => toast.success(t("review_screen.sent_done")),
            onError,
          })
        }
      >
        {t("review_screen.send_to_approval")}
      </Button>
    );
  }
  return FINISHED.has(outcome.kind) && onNextMarket ? (
    <Button onClick={onNextMarket}>{t("review_steps.next_market")}</Button>
  ) : null;
}
