import { toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useAcceptRows } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";

/** Сколько строк сервер принимает одним запросом (`POST /admin/rows/accept-bulk`). */
const BULK_ACCEPT_MAX_ITEMS = 500;

/** «Принять все»: строки без замечаний принимаются одним действием, большой маркет — частями. */
export function useAcceptClean(rows: readonly ReviewRow[]) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const acceptMany = useAcceptRows();
  const accept = async () => {
    const items = rows.map((row) => ({ row_id: row.id, version: row.version }));
    const counts = { accepted: 0, conflict: 0, skipped: 0 };
    try {
      for (let start = 0; start < items.length; start += BULK_ACCEPT_MAX_ITEMS) {
        const { results } = await acceptMany.mutateAsync(
          items.slice(start, start + BULK_ACCEPT_MAX_ITEMS),
        );
        for (const item of results) counts[item.outcome] += 1;
      }
      toast.success(
        counts.conflict + counts.skipped === 0
          ? t("review_screen.bulk_accepted", { count: counts.accepted })
          : t("review_screen.bulk_done", counts),
      );
    } catch (failure) {
      toast.error(reviewErrorText(failure, t, locale));
    }
  };
  return { accept: () => void accept(), pending: acceptMany.isPending };
}
