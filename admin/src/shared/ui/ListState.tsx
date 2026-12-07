import { appIcons, Button, EmptyState, useIsMobile, type LucideIcon } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { QueryErrorState } from "./QueryErrorState";
import { RowsSkeleton } from "./RowsSkeleton";

interface ListStateProps<T> {
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  /** Данные; `undefined` пока грузятся. */
  items: readonly T[] | undefined;
  isFiltered: boolean;
  onReset: () => void;
  emptyIcon?: LucideIcon;
  emptyTitle: string;
  emptyText: string;
  /** Действие пустого состояния без фильтров («Добавить …»); `null` — нет прав. */
  emptyAction: ReactNode;
  children: (items: readonly T[]) => ReactNode;
}

/** Четыре состояния списка (States): скелет, ошибка с повтором, «ничего не найдено» / «пусто», данные. */
export function ListState<T>({
  isPending,
  error,
  onRetry,
  items,
  isFiltered,
  onReset,
  emptyIcon,
  emptyTitle,
  emptyText,
  emptyAction,
  children,
}: ListStateProps<T>) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  if (isPending) return <RowsSkeleton size={isMobile ? "card" : "row"} />;
  if (error) return <QueryErrorState error={error} onRetry={onRetry} variant="block" />;
  if (!items || items.length === 0) {
    return isFiltered ? (
      <EmptyState
        icon={appIcons.searchEmpty}
        title={t("settings_common.empty_filtered_title")}
        description={t("settings_common.empty_filtered_text")}
        actions={
          <Button variant="secondary" onClick={onReset}>
            {t("settings_common.reset_filters")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyText}
        actions={emptyAction}
      />
    );
  }
  return children(items);
}
