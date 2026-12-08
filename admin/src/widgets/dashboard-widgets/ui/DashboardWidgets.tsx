import { appIcons, Button, ConfirmSheet, EmptyState, Icon, Skeleton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ROUTES } from "@/shared/config/routes";
import { QueryErrorState } from "@/shared/ui";
import { useLayoutEditor } from "../model/use-layout-editor";
import { WidgetCard } from "./WidgetCard";

/**
 * «Мои виджеты» под оперативной частью дашборда (AD-7.01): раскладка сотрудника из `GET /dashboard/layout`.
 * «Настроить» — порядок, размер, фильтры, «Убрать» и «Сбросить»; «Добавить виджет» ведёт в каталог.
 * Сетка 12 колонок с `lg` (узкий — треть, половина, во всю ширину), ниже — все во всю ширину.
 */
export function DashboardWidgets() {
  const { t } = useTranslation();
  const editor = useLayoutEditor();
  const [editing, setEditing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const shown = editor.widgets.flatMap((widget) => {
    const item = editor.byType.get(widget.type);
    return item ? [{ widget, item }] : [];
  });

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
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {shown.map(({ widget, item }, index) => (
          <WidgetCard
            key={widget.id}
            widget={widget}
            item={item}
            index={index}
            count={shown.length}
            editing={editing}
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
        {editing && !editor.isDefault ? (
          <Button variant="link" onClick={() => setConfirmReset(true)}>
            <Icon icon={appIcons.undo} />
            {t("widgets.reset")}
          </Button>
        ) : null}
        {shown.length > 0 ? (
          <Button variant="secondary" onClick={() => setEditing((on) => !on)}>
            <Icon icon={editing ? appIcons.check : appIcons.edit} />
            {editing ? t("widgets.done") : t("widgets.customize")}
          </Button>
        ) : null}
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
