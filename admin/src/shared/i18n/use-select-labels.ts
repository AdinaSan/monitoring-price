import type { SelectLabels } from "@pm/ui";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

/**
 * Подписи списков выбора с поиском кита (`UiProvider selectLabels`) на языке интерфейса.
 * `t` из react-i18next меняется при смене языка — вместе с ним и подписи.
 */
export function useSelectLabels(): SelectLabels {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      search: t("select.search"),
      empty: t("select.nothing_found"),
      done: t("select.done"),
      selectAll: t("select.select_all"),
      clearAll: t("select.clear_all"),
      selectedCount: (count) => t("select.selected_count", { count }),
      remove: (item) => t("select.remove_item", { item }),
    }),
    [t],
  );
}
