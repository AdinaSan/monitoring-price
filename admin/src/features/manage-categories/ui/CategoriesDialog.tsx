import { appIcons, Button, Icon, ResponsiveDialog, Switch } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCategories } from "@/entities/catalog";
import { useCanManageSettings } from "@/entities/session";
import type { Category } from "@/shared/api";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { CategoryForm } from "./CategoryForm";
import { CategoryRows } from "./CategoryRows";

const LIST_PAGE_SIZE = 100;

interface CategoriesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** «Категории»: список с числом SKU, создание, изменение, архив и восстановление (суперадмин); остальным — просмотр. */
export function CategoriesDialog({ open, onOpenChange }: CategoriesDialogProps) {
  const { t } = useTranslation();
  const canManage = useCanManageSettings();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const categories = useCategories({
    archive: showArchived ? "all" : "active",
    page_size: LIST_PAGE_SIZE,
  });

  const close = (next: boolean) => {
    if (!next) setEditing(null);
    onOpenChange(next);
  };

  let body;
  if (editing) {
    body = (
      <CategoryForm category={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
    );
  } else if (categories.isPending) {
    body = <RowsSkeleton />;
  } else if (categories.error) {
    body = <QueryErrorState error={categories.error} onRetry={() => void categories.refetch()} />;
  } else {
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-tap items-center gap-2 text-body">
            <Switch checked={showArchived} onCheckedChange={setShowArchived} />
            {t("catalog.show_archived")}
          </label>
          {canManage ? (
            <Button variant="secondary" onClick={() => setEditing("new")}>
              <Icon icon={appIcons.add} />
              {t("catalog.category_add")}
            </Button>
          ) : null}
        </div>
        <CategoryRows
          categories={categories.data.items}
          canManage={canManage}
          onEdit={setEditing}
        />
      </div>
    );
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={close}
      title={
        editing
          ? editing === "new"
            ? t("catalog.category_create_title")
            : t("catalog.category_edit_title")
          : t("catalog.categories_title")
      }
      description={editing ? undefined : t("catalog.categories_description")}
      closeLabel={t("header.close")}
      size="lg"
    >
      {body}
    </ResponsiveDialog>
  );
}
