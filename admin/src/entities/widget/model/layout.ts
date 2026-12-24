import {
  WIDGET_SIZES,
  type LayoutWidget,
  type WidgetFilters,
  type WidgetSize,
  type WidgetType,
} from "@/shared/api";

/** Не больше виджетов на дашборде (`SaveDashboardLayout.widgets.maxItems`). */
export const MAX_DASHBOARD_WIDGETS = 24;
/** Длина id виджета в раскладке (`LayoutWidget.id.maxLength`). */
export const WIDGET_ID_MAX_LENGTH = 64;

export type MoveDirection = "up" | "down";

/** Новый id виджета: `<тип>-<n>`, свободный в раскладке; укладывается в 64 символа. */
export function newWidgetId(type: WidgetType, widgets: readonly LayoutWidget[]): string {
  const taken = new Set(widgets.map((item) => item.id));
  let n = widgets.length + 1;
  while (taken.has(`${type}-${String(n)}`)) n += 1;
  return `${type}-${String(n)}`.slice(0, WIDGET_ID_MAX_LENGTH);
}

export function canAddWidget(widgets: readonly LayoutWidget[]): boolean {
  return widgets.length < MAX_DASHBOARD_WIDGETS;
}

/** Добавить виджет в конец раскладки. */
export function addWidget(
  widgets: readonly LayoutWidget[],
  draft: { type: WidgetType; size: WidgetSize; filters: WidgetFilters },
): LayoutWidget[] {
  return [...widgets, { id: newWidgetId(draft.type, widgets), ...draft }];
}

export function removeWidget(widgets: readonly LayoutWidget[], id: string): LayoutWidget[] {
  return widgets.filter((item) => item.id !== id);
}

/** Сдвинуть виджет на одно место; у края — без изменений. */
export function moveWidget(
  widgets: readonly LayoutWidget[],
  id: string,
  direction: MoveDirection,
): LayoutWidget[] {
  const from = widgets.findIndex((item) => item.id === id);
  const to = direction === "up" ? from - 1 : from + 1;
  const moving = widgets[from];
  const target = widgets[to];
  if (from < 0 || !moving || !target) return [...widgets];
  const next = [...widgets];
  next[from] = target;
  next[to] = moving;
  return next;
}

/** Поменять размер и/или фильтры одного виджета. */
export function updateWidget(
  widgets: readonly LayoutWidget[],
  id: string,
  patch: Partial<Pick<LayoutWidget, "size" | "filters">>,
): LayoutWidget[] {
  return widgets.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

/** Типы, которые уже стоят на дашборде (метка «На дашборде» в каталоге). */
export function typesOnDashboard(widgets: readonly LayoutWidget[]): Set<WidgetType> {
  return new Set(widgets.map((item) => item.type));
}

export type SizeStep = "narrower" | "wider";

/** Соседний размер из допустимых каталогом; у края — `null`. */
export function stepSize(
  sizes: readonly WidgetSize[],
  size: WidgetSize,
  step: SizeStep,
): WidgetSize | null {
  const rank = WIDGET_SIZES.indexOf(size);
  const allowed = WIDGET_SIZES.filter((item) => sizes.includes(item));
  const next =
    step === "wider"
      ? allowed.find((item) => WIDGET_SIZES.indexOf(item) > rank)
      : allowed.findLast((item) => WIDGET_SIZES.indexOf(item) < rank);
  return next ?? null;
}
