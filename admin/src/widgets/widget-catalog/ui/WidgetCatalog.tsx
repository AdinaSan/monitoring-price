import { breakpointsPx } from "@pm/design-system";
import { appIcons, Icon, ResponsiveDialog, Skeleton, useMediaQuery } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  typesOnDashboard,
  useWidgetCatalog,
  type CatalogFilter as Filter,
} from "@/entities/widget";
import type { WidgetType } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { PageTitle, QueryErrorState } from "@/shared/ui";
import { useAddWidget } from "../model/use-add-widget";
import { CatalogCard } from "./CatalogCard";
import { CatalogFilter } from "./CatalogFilter";
import { WidgetConfigurator } from "./WidgetConfigurator";

/** С этой ширины предпросмотр и настройки — колонкой справа (макет), уже — в окне / шторке. */
const ASIDE_QUERY = `(min-width: ${String(breakpointsPx.xl)}px)`;

/**
 * «Добавить виджет» (макет Widgets, AD-7.01): разделы каталога, карточки с мини-превью,
 * предпросмотр на живых данных и настройки выбранного виджета, «Добавить на дашборд».
 */
export function WidgetCatalog() {
  const { t } = useTranslation();
  const catalog = useWidgetCatalog();
  const adder = useAddWidget();
  const wide = useMediaQuery(ASIDE_QUERY);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<WidgetType | null>(null);
  const items = catalog.data?.items ?? [];
  const shown = items.filter((item) => filter === "all" || item.category === filter);
  const onDashboard = typesOnDashboard(adder.widgets);
  const current = items.find((item) => item.type === (selected ?? (wide ? items[0]?.type : null)));

  let grid;
  if (catalog.isPending) {
    grid = (
      <div role="status" aria-label={t("common.loading")} className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    );
  } else if (catalog.error) {
    grid = (
      <QueryErrorState
        error={catalog.error}
        onRetry={() => void catalog.refetch()}
        variant="block"
      />
    );
  } else {
    grid = (
      <div className="grid gap-4 md:grid-cols-2">
        {shown.map((item) => (
          <CatalogCard
            key={item.type}
            item={item}
            selected={current?.type === item.type}
            onDashboard={onDashboard.has(item.type)}
            onSelect={() => setSelected(item.type)}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to={ROUTES.dashboard}
        className="inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring"
      >
        <Icon icon={appIcons.chevronLeft} />
        {t("widgets.back")}
      </Link>
      <div className="flex flex-col gap-2">
        <PageTitle>{t("widgets.catalog_title")}</PageTitle>
        <p className="text-body text-text-secondary">{t("widgets.catalog_sub")}</p>
      </div>
      <CatalogFilter items={items} value={filter} onChange={setFilter} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_27.5rem]">
        {grid}
        {wide ? (
          <aside className="sticky top-4" aria-label={t("widgets.settings_title")}>
            {current ? (
              <WidgetConfigurator key={current.type} item={current} adder={adder} framed />
            ) : (
              <p className="text-body text-text-secondary">{t("widgets.pick_widget")}</p>
            )}
          </aside>
        ) : null}
      </div>
      {!wide && current ? (
        <ResponsiveDialog
          open
          onOpenChange={(open) => !open && setSelected(null)}
          title={t(`widgets.${current.type}.title`)}
          description={t(`widgets.${current.type}.description`)}
          closeLabel={t("header.close")}
          size="lg"
        >
          <WidgetConfigurator key={current.type} item={current} adder={adder} framed={false} />
        </ResponsiveDialog>
      ) : null}
    </div>
  );
}
