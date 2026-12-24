import type { TFunction } from "i18next";
import type { ReviewOutcome } from "@/entities/review";
import type { ReviewStore } from "@/shared/api";

/** Итог по маркету для человека: что можно сделать или почему ещё нельзя. */
export function outcomeText(outcome: ReviewOutcome, store: ReviewStore, t: TFunction): string {
  const name = store.sent_to_approval_by?.full_name ?? "";
  switch (outcome.kind) {
    case "approve":
      return store.sent_to_approval_at === null
        ? t("review_screen.hint_ready_approve")
        : t("review_steps.approve_ready", { name });
    case "send":
      return t("review_screen.hint_ready");
    case "approved":
      return t("review_steps.approved_text");
    case "sent":
      return t("review_steps.sent_text", { name });
    case "four_eyes":
      return t("review_screen.approve_four_eyes");
    case "not_collected":
      return t("review_steps.out_not_collected");
    case "view_only":
      return t("review_steps.out_view_only");
    case "collecting":
      return t("review_steps.out_collecting", {
        done: store.rows.total - store.rows.not_marked,
        total: store.rows.total,
      });
    case "not_marked":
    case "rework": {
      const key = `review_steps.out_${outcome.kind}` as const;
      return outcome.closed
        ? t(`${key}_closed`, { count: outcome.count })
        : t(key, { count: outcome.count });
    }
    case "remarks":
    case "clean":
      return t(`review_steps.out_${outcome.kind}`, { count: outcome.count });
  }
}

/** Короткая строка «Итога» сбоку. */
export function outcomeSummary(outcome: ReviewOutcome, t: TFunction): string {
  return outcome.kind === "not_marked" || outcome.kind === "rework"
    ? t(`review_steps.sum_${outcome.kind}`, { number: outcome.count })
    : t(`review_steps.sum_${outcome.kind}`);
}
