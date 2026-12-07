import { Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";

interface RowsSkeletonProps {
  rows?: number;
  /** Высота строки: `row` — строка списка, `card` — карточка. */
  size?: "row" | "card";
}

const DEFAULT_ROWS = 4;

/** Скелет списка на время загрузки (States): статус для скринридера и пульсирующие строки. */
export function RowsSkeleton({ rows = DEFAULT_ROWS, size = "row" }: RowsSkeletonProps) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t("common.loading")} className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className={size === "row" ? "h-14" : "h-28"} />
      ))}
    </div>
  );
}
