import { Link, Navigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, Skeleton, appIcons } from "@pm/ui";
import { paths } from "@/app/routes";
import { useTaskRows } from "@/entities/sku";
import { useLockGuard } from "@/features/lock-guard";
import { useSkuFilterParams } from "@/features/sku-search";
import { SkuCardScreen } from "./sku-card-screen";

/** Карточка SKU: строка берётся из кэша списка (тот же запрос, без второго обращения к серверу). */
export function SkuCardPage() {
  const { t } = useTranslation();
  const { taskId = "", rowId = "" } = useParams();
  const rows = useTaskRows(taskId);
  const filters = useSkuFilterParams();
  const guard = useLockGuard(rows.data?.task);

  if (guard.lost) return <Navigate to={paths.lockLost(taskId)} replace />;

  const { data } = rows;
  if (!data) {
    return rows.isError ? (
      <EmptyState
        icon={appIcons.offline}
        title={t("app.auth.network_title")}
        description={t("app.auth.network_text")}
        actions={<Button onClick={() => void rows.refetch()}>{t("app.auth.retry")}</Button>}
      />
    ) : (
      <div className="flex flex-col gap-3 p-4" aria-busy>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-32 w-full rounded-card" />
      </div>
    );
  }

  const row = data.rows.find((item) => item.id === rowId);
  if (!row) {
    return (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("common.page_not_found")}
        actions={
          <Button asChild>
            <Link to={`${paths.skuList(taskId)}${filters.search}`} replace>
              {t("common.back_to_list")}
            </Link>
          </Button>
        }
      />
    );
  }
  return <SkuCardScreen key={row.id} taskId={taskId} row={row} data={data} />;
}
