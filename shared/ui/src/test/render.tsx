import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { UiProvider } from "../components/ui-provider";
import type { ResponsiveMode } from "../hooks/responsive-mode-context";
import type { SelectLabels } from "../responsive/select-labels";

/** Подписи для тестов; в приложениях они приходят из `@pm/i18n` (`select.*`). */
export const TEST_SELECT_LABELS: SelectLabels = {
  search: "Поиск",
  empty: "Ничего не найдено",
  done: "Готово",
  selectAll: "Выбрать все",
  clearAll: "Снять все",
  selectedCount: (count) => `Выбрано: ${String(count)}`,
  remove: (item) => `Убрать ${item}`,
};

/** Рендер в провайдере кита с принудительным режимом: `desktop` — поповер, `mobile` — шторка. */
export function renderUi(ui: ReactElement, mode: Exclude<ResponsiveMode, "auto"> = "desktop") {
  return render(
    <UiProvider mode={mode} toaster={false} selectLabels={TEST_SELECT_LABELS}>
      {ui}
    </UiProvider>,
  );
}
