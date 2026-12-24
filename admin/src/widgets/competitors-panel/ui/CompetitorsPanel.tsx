import { appIcons, Banner, Button, Icon } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { NONE, useCompetitors } from "@/entities/location";
import { useCanManageSettings } from "@/entities/session";
import { ROUTES } from "@/shared/config/routes";
import { ListPagination, ListState } from "@/shared/ui";
import type { CompetitorsDialog } from "../model/dialog-state";
import { useCompetitorFilters } from "../model/use-competitor-filters";
import { CompetitorFilters } from "./CompetitorFilters";
import { CompetitorGroup } from "./CompetitorGroup";
import { CompetitorsDialogs } from "./CompetitorsDialogs";

/** «Конкуренты»: сети и базары, внутри каждого — его маркеты; добавление в одном окне и загрузка Excel. */
export function CompetitorsPanel() {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const { filters, query, update, reset, setPage, isFiltered } = useCompetitorFilters();
  const competitors = useCompetitors(query);
  const [dialog, setDialog] = useState<CompetitorsDialog | null>(null);
  const autoOpen = query.q !== undefined || filters.regionId !== NONE;
  const actions = canManage ? (
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" asChild>
        <Link to={ROUTES.settingsCompetitorsImport}>
          <Icon icon={appIcons.upload} />
          {t("competitors.import")}
        </Link>
      </Button>
      <Button onClick={() => setDialog({ kind: "create" })}>
        <Icon icon={appIcons.add} />
        {t("competitors.add")}
      </Button>
    </div>
  ) : null;

  return (
    <section className="flex flex-col gap-4" aria-label={t("competitors.title")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-prose text-body text-text-secondary">{t("competitors.lead")}</p>
        {actions}
      </div>
      <CompetitorFilters values={filters} onChange={update} />
      <ListState
        isPending={competitors.isPending}
        error={competitors.error}
        onRetry={() => void competitors.refetch()}
        items={competitors.data?.items}
        isFiltered={isFiltered}
        onReset={reset}
        emptyIcon={appIcons.store}
        emptyTitle={t("competitors.empty_title")}
        emptyText={t("competitors.empty_text")}
        emptyAction={actions}
      >
        {(items) => (
          <div aria-busy={competitors.isFetching} className="flex flex-col gap-3">
            {items.map((competitor) => (
              <CompetitorGroup
                key={`${competitor.id}-${String(autoOpen)}`}
                competitor={competitor}
                canManage={canManage}
                defaultOpen={autoOpen}
                onDialog={setDialog}
              />
            ))}
            {competitors.data ? (
              <ListPagination meta={competitors.data.meta} onPage={setPage} />
            ) : null}
          </div>
        )}
      </ListState>
      <Banner variant="info">{t("competitors.note")}</Banner>
      <CompetitorsDialogs dialog={dialog} onClose={() => setDialog(null)} />
    </section>
  );
}
