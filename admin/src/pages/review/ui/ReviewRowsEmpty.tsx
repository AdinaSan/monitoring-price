import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ReviewRowFilter } from "@/shared/api";

interface ReviewRowsEmptyProps {
  filter: ReviewRowFilter;
  /** Маркет можно передать на утверждение (`send_block` пуст). */
  canSend: boolean;
  onShowAll: () => void;
}

/**
 * Нет строк под выбранным фильтром (States): «Предупреждений нет» и «Все строки проверены» — успех
 * с подсказкой про передачу на утверждение; для «Все» — маркет без строк. Кнопка «Показать все строки».
 */
export function ReviewRowsEmpty({ filter, canSend, onShowAll }: ReviewRowsEmptyProps) {
  const { t } = useTranslation();
  const success = filter === "warnings" || filter === "not_checked";
  const showAll =
    filter === "all" ? null : (
      <Button variant="secondary" onClick={onShowAll}>
        {t("review_screen.show_all_rows")}
      </Button>
    );
  return (
    <EmptyState
      tone={success ? "success" : "neutral"}
      icon={success ? appIcons.success : appIcons.empty}
      title={t(`review_screen.empty_${filter}_title`)}
      description={success && canSend ? t("review_screen.empty_can_send") : undefined}
      actions={showAll}
    />
  );
}
