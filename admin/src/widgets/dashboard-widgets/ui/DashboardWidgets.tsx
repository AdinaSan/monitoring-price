import { appIcons, Button, ConfirmSheet, EmptyState, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useDashboardPeriod } from "@/entities/dashboard";
import { packRows, ROW_COLUMNS } from "@/entities/widget";
import { ROUTES } from "@/shared/config/routes";
import { QueryErrorState } from "@/shared/ui";
import { useLayoutEditor } from "../model/use-layout-editor";
import { SectionActions } from "./SectionActions";
import { WidgetCard } from "./WidgetCard";

/**
 * «Мои виджеты» под оперативной частью дашборда (AD-7.01): раскладка сотрудника из `GET /dashboard/layout`.
 * Размер, порядок, настройки и «Убрать» — прямо на карточке; «Добавить виджет» ведёт в каталог.
 * Сетка 12 колонок с `lg`: ряды без пустых мест (`packRows`) и карточки одной высоты; ниже — во всю ширину.
 */
export function DashboardWidgets() {
  const { t } = useTranslation();
  const editor = useLayoutEditor();
  const { period } = useDashboardPeriod();
  const [confirmReset, setConfirmReset] = useState(false);
  const shown = editor.widgets.flatMap((widget) => {
    const item = editor.byType.get(widget.type);
    return item ? [{ widget, item }] : [];
  });
  const columns = packRows(shown.map(({ widget }) => widget.size));

  let body;
  if (editor.isPending) {
    body = (
      <div role="status" aria-label={t("common.loading")} className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-64 lg:col-span-6" />
        <Skeleton className="h-64 lg:col-span-6" />
      </div>
    );
  } else if (editor.error) {
    body = <QueryErrorState error={editor.error} onRetry={editor.retry} variant="block" />;
  } else if (shown.length === 0) {
    body = (
      <EmptyState
        icon={appIcons.dashboard}
        title={t("widgets.empty_title")}
        description={t("widgets.empty_text")}
        actions={
          <Button asChild>
            <Link to={ROUTES.widgets}>{t("common.add_widget")}</Link>
          </Button>
        }
      />
    );
  } else {
    body = (
      <div className="grid gap-6 lg:grid-cols-12">
        {shown.map(({ widget, item }, index) => (
          <WidgetCard
            key={widget.id}
            widget={widget}
            item={item}
            index={index}
            count={shown.length}
            columns={columns[index] ?? ROW_COLUMNS}
            period={period}
            editor={editor}
          />
        ))}
      </div>
    );
  }

  return (
    <section aria-labelledby="dashboard-widgets-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto flex min-w-0 flex-col">
          <h2 id="dashboard-widgets-title" className="text-section-title">
            {t("widgets.section_title")}
          </h2>
          {editor.isDefault && !editor.isPending ? (
            <span className="text-label text-text-secondary">{t("widgets.section_default")}</span>
          ) : null}
        </div>
        {editor.isPending || editor.error ? null : (
          <SectionActions
            canAdd={shown.length > 0}
            canReset={!editor.isDefault}
            onReset={() => setConfirmReset(true)}
          />
        )}
      </div>
      {body}
      <ConfirmSheet
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t("widgets.reset_title")}
        description={t("widgets.reset_text")}
        confirmLabel={t("widgets.reset")}
        cancelLabel={t("actions.cancel")}
        onConfirm={editor.reset}
      />
    </section>
  );
}
