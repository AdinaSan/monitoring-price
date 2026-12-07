import { appIcons, Button, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { PaginationMeta } from "@/shared/api";

interface StaffPaginationProps {
  meta: PaginationMeta;
  onPage: (page: number) => void;
}

/** «Назад / Страница 2 из 5 / Вперёд» и общее число сотрудников; скрыт, если страница одна. */
export function StaffPagination({ meta, onPage }: StaffPaginationProps) {
  const { t } = useTranslation();
  if (meta.total_pages <= 1) {
    return (
      <p className="text-label text-text-secondary">{t("staff.total", { count: meta.total })}</p>
    );
  }
  return (
    <nav aria-label={t("staff.pagination")} className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        <Icon icon={appIcons.chevronLeft} />
        {t("staff.prev")}
      </Button>
      <span className="text-body tnum">
        {t("staff.page_of", { page: meta.page, pages: meta.total_pages })}
      </span>
      <Button
        variant="secondary"
        disabled={meta.page >= meta.total_pages}
        onClick={() => onPage(meta.page + 1)}
      >
        {t("staff.next")}
        <Icon icon={appIcons.chevronRight} />
      </Button>
      <span className="text-label text-text-secondary">
        {t("staff.total", { count: meta.total })}
      </span>
    </nav>
  );
}
