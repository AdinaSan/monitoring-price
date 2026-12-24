import { appIcons, Button, ConfirmSheet, Icon, toast } from "@pm/ui";
import { useState } from "react";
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

/**
 * Одна кнопка шага «Итог»: передать, утвердить или открыть следующий маркет; нельзя — кнопки нет.
 * Если оператор отметил не все товары, офис подтверждает, что передаёт маркет без них (Q-68):
 * сервер без этого согласия откажет.
 */
export function FinalButton({ store, outcome, onNextMarket }: FinalButtonProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const send = useSendToApproval();
  const approve = useApproveStore();
  const [confirming, setConfirming] = useState(false);
  const notMarked = store.rows.not_marked;
  const onError = (error: unknown) => toast.error(reviewErrorText(error, t, locale));

  if (outcome.kind !== "approve" && outcome.kind !== "send") {
    return FINISHED.has(outcome.kind) && onNextMarket ? (
      <Button onClick={onNextMarket}>{t("review_steps.next_market")}</Button>
    ) : null;
  }

  const approving = outcome.kind === "approve";
  // Переданный маркет утверждает уже другой человек: согласие дал тот, кто передавал.
  const needsConsent = notMarked > 0 && store.sent_to_approval_at === null;
  const action = approving ? approve : send;
  const label = t(approving ? "review_screen.approve_market" : "review_screen.send_to_approval");
  const run = (acceptNotMarked: boolean) =>
    action.mutateAsync(
      { taskId: store.task_id, version: store.version, acceptNotMarked },
      {
        onSuccess: () =>
          toast.success(t(approving ? "review_screen.approved_done" : "review_screen.sent_done")),
        onError,
      },
    );

  return (
    <>
      <Button
        loading={action.isPending}
        onClick={() => {
          if (needsConsent) setConfirming(true);
          else void run(false).catch(() => undefined);
        }}
      >
        {approving ? <Icon icon={appIcons.check} /> : null}
        {label}
      </Button>
      <ConfirmSheet
        open={confirming}
        onOpenChange={setConfirming}
        title={t("review_steps.partial_title", { count: notMarked })}
        description={t("review_steps.partial_text")}
        confirmLabel={label}
        cancelLabel={t("actions.cancel")}
        onConfirm={() => run(true)}
      />
    </>
  );
}
