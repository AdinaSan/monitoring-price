import { appIcons, Button, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { PaginationMeta } from "@/shared/api";

interface ListPaginationProps {
  meta: PaginationMeta;
  onPage: (page: number) => void;
}

/** «Назад / Страница 2 из 5 / Вперёд» и общее число записей; при одной странице — только число. */
export function ListPagination({ meta, onPage }: ListPaginationProps) {
  const { t } = useTranslation();
  if (meta.total_pages <= 1) {
    return (
      <p className="text-label text-text-secondary">{t("list.total", { count: meta.total })}</p>
    );
  }
  return (
    <nav aria-label={t("list.pagination")} className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        <Icon icon={appIcons.chevronLeft} />
        {t("list.prev")}
      </Button>
      <span className="text-body tnum">
        {t("list.page_of", { page: meta.page, pages: meta.total_pages })}
      </span>
      <Button
        variant="secondary"
        disabled={meta.page >= meta.total_pages}
        onClick={() => onPage(meta.page + 1)}
      >
        {t("list.next")}
        <Icon icon={appIcons.chevronRight} />
      </Button>
      <span className="text-label text-text-secondary">
        {t("list.total", { count: meta.total })}
      </span>
    </nav>
  );
}
