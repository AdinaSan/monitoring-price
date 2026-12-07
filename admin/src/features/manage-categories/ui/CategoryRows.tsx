import { appIcons, Button, Icon, IconButton } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { categoryName, useSetCategoryArchived } from "@/entities/catalog";
import type { Category } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ArchivedTag, ConfirmAction } from "@/shared/ui";

interface CategoryRowsProps {
  categories: readonly Category[];
  canManage: boolean;
  onEdit: (category: Category) => void;
}

/** Строки категорий: название, группа, число SKU, действия; архив — через подтверждение. */
export function CategoryRows({ categories, canManage, onEdit }: CategoryRowsProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const archive = useSetCategoryArchived();
  const [target, setTarget] = useState<Category | null>(null);

  if (categories.length === 0) {
    return <p className="text-body text-text-secondary">{t("catalog.categories_empty")}</p>;
  }
  return (
    <>
      <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
        {categories.map((category) => {
          const archived = category.archived_at !== null;
          return (
            <li key={category.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-body-strong break-words">{categoryName(category, locale)}</p>
                <p className="text-label text-text-secondary">
                  {category.product_group ? t(`catalog.group_${category.product_group}`) : "—"}
                  {" · "}
                  {t("catalog.sku_count", { count: category.sku_count })}
                </p>
              </div>
              {archived ? <ArchivedTag /> : null}
              {canManage ? (
                <div className="flex items-center gap-1">
                  {archived ? (
                    <Button
                      variant="secondary"
                      onClick={() => void archive.mutateAsync({ id: category.id, archived: false })}
                    >
                      <Icon icon={appIcons.refresh} />
                      {t("settings_common.restore")}
                    </Button>
                  ) : (
                    <>
                      <IconButton
                        icon={appIcons.edit}
                        label={`${t("settings_common.edit")}: ${category.name_ru}`}
                        onClick={() => onEdit(category)}
                      />
                      <IconButton
                        icon={appIcons.delete}
                        label={`${t("settings_common.archive")}: ${category.name_ru}`}
                        onClick={() => setTarget(category)}
                      />
                    </>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <ConfirmAction
        open={target !== null}
        onClose={() => setTarget(null)}
        title={t("catalog.category_archive_title", { name: target?.name_ru ?? "" })}
        description={t("catalog.category_archive_text")}
        confirmLabel={t("settings_common.archive")}
        destructive
        successMessage={t("settings_common.archived_toast")}
        run={() =>
          target ? archive.mutateAsync({ id: target.id, archived: true }) : Promise.resolve()
        }
      />
    </>
  );
}
