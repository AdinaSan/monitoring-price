import { OfflineBanner } from "@/widgets/offline-banner";
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { rowStatusLabelKey } from "@pm/i18n";
import {
  Banner,
  Button,
  EmptyState,
  ProgressBar,
  Segment,
  Skeleton,
  appIcons,
  type MenuEntry,
  type SegmentOption,
} from "@pm/ui";
import { ROUTES, paths } from "@/app/routes";
import { SKU_FILTERS, countByFilter, countDone, useTaskRows, type SkuFilter } from "@/entities/sku";
import { FinishTaskSheet } from "@/features/finish-task";
import { useActualActions } from "@/features/mark-actual";
import { useLockGuard } from "@/features/lock-guard";
import { ReleaseTaskSheet } from "@/features/release-task";
import { SearchField, useSkuFilterParams } from "@/features/sku-search";
import { ActionBar } from "@/widgets/action-bar";
import { CollectHeader } from "@/widgets/collect-header";
import { TopBar } from "@/widgets/top-bar";
import { buildListItems } from "../model/build-list-items";
import { SkuListEmpty } from "./sku-list-empty";
import { VirtualSkuList } from "./virtual-sku-list";

const SKELETON_ROWS = [0, 1, 2, 3, 4];

function filterLabelKey(filter: SkuFilter) {
  return filter === "all" ? "common.all" : rowStatusLabelKey(filter);
}

/**
 * Список SKU (WA-3.06, WA-3.07): шапка с кольцом времени и меню, прогресс, поиск со сканером, фильтр по статусу,
 * виртуализированные строки по категориям, «✓ Актуально» и «Остальные N — актуальны», нижняя панель.
 */
export function SkuListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "" } = useParams();
  const rows = useTaskRows(taskId);
  const filters = useSkuFilterParams();
  const actual = useActualActions(taskId);
  const guard = useLockGuard(rows.data?.task);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const openScanner = () => void navigate(paths.scanner(taskId, filters.search));

  if (guard.lost) return <Navigate to={paths.lockLost(taskId)} replace />;

  const data = rows.data;
  const items = data
    ? buildListItems({
        rows: data.rows,
        categories: data.categories,
        filter: filters.filter,
        query: filters.query,
      })
    : [];
  const counts = data ? countByFilter(data.rows) : null;
  const done = data ? countDone(data.rows) : 0;
  const total = data?.rows.length ?? 0;

  const menuItems: MenuEntry[] = [
    {
      id: "release",
      label: t("common.release"),
      icon: appIcons.logout,
      onSelect: () => setReleaseOpen(true),
    },
  ];
  const filterOptions: SegmentOption<SkuFilter>[] = SKU_FILTERS.map((value) => ({
    value,
    label: t(filterLabelKey(value)),
    count: counts?.[value],
  }));

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <TopBar />
      <OfflineBanner />
      {data ? <CollectHeader task={data.task} menuItems={menuItems} /> : null}
      {rows.isError && !data ? (
        <EmptyState
          icon={appIcons.offline}
          title={t("app.auth.network_title")}
          description={t("app.auth.network_text")}
          actions={<Button onClick={() => void rows.refetch()}>{t("app.auth.retry")}</Button>}
        />
      ) : null}
      {rows.isPending ? (
        <div className="flex flex-col gap-3 px-4" aria-busy>
          {SKELETON_ROWS.map((id) => (
            <Skeleton key={id} className="h-20 w-full rounded-card" />
          ))}
        </div>
      ) : null}
      {data ? (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex flex-col gap-3 px-4">
            <ProgressBar value={done} max={total} label={t("common.progress", { done, total })} />
            <SearchField
              value={filters.query}
              onValueChange={filters.setQuery}
              onScan={openScanner}
            />
            <Segment
              layout="grid"
              aria-label={t("app.sku.filter_label")}
              options={filterOptions}
              value={filters.filter}
              onValueChange={filters.setFilter}
            />
            {actual.notice ? (
              <Banner
                variant={actual.notice.tone === "error" ? "error" : "info"}
                action={
                  <Button variant="link" onClick={actual.clearNotice}>
                    {t("app.auth.close")}
                  </Button>
                }
              >
                {actual.notice.text}
              </Banner>
            ) : null}
          </div>
          {items.length === 0 ? (
            <SkuListEmpty onReset={filters.reset} onScan={openScanner} />
          ) : (
            <VirtualSkuList
              taskId={taskId}
              items={items}
              search={filters.search}
              onMarkRow={(rowId) => void actual.markRow(rowId)}
              onMarkRest={(categoryId) => void actual.markRest(categoryId)}
            />
          )}
        </div>
      ) : null}
      <ActionBar
        secondary={{
          label: t("sku.photo"),
          icon: appIcons.camera,
          onClick: () => void navigate(paths.photoNew(taskId)),
        }}
        primary={{ label: t("common.finish"), onClick: () => setFinishOpen(true) }}
      />
      {data ? (
        <FinishTaskSheet
          taskId={taskId}
          rows={data.rows}
          open={finishOpen}
          onOpenChange={setFinishOpen}
          onFinished={() => void navigate(paths.summary(taskId))}
        />
      ) : null}
      {data ? (
        <ReleaseTaskSheet
          task={data.task}
          done={done}
          total={total}
          open={releaseOpen}
          onOpenChange={setReleaseOpen}
          onReleased={() => void navigate(ROUTES.tasks, { replace: true })}
        />
      ) : null}
    </main>
  );
}
