import { Card, CardHeader, CardTitle, cn } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DashboardPeriod } from "@/entities/dashboard";
import { useRegion } from "@/entities/region";
import {
  effectiveFilters,
  hasPinnedWave,
  missingRequired,
  spanClass,
  useWidgetData,
  WidgetBody,
} from "@/entities/widget";
import { WidgetSettingsDialog } from "@/features/configure-widget";
import type { LayoutWidget, WidgetCatalogItem } from "@/shared/api";
import type { LayoutEditor } from "../model/use-layout-editor";
import { WidgetActions } from "./WidgetActions";
import { WidgetSummary } from "./WidgetSummary";

interface WidgetCardProps {
  widget: LayoutWidget;
  item: WidgetCatalogItem;
  index: number;
  count: number;
  /** Ширина в колонках ряда после раскладки (`packRows`). */
  columns: number;
  period: DashboardPeriod;
  editor: LayoutEditor;
}

/** Виджет на дашборде: заголовок с действиями, что показано и данные во всю высоту ряда. */
export function WidgetCard({
  widget,
  item,
  index,
  count,
  columns,
  period,
  editor,
}: WidgetCardProps) {
  const { t } = useTranslation();
  const { regionId } = useRegion();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const title = t(`widgets.${widget.type}.title`);
  const filters = effectiveFilters(item, widget.filters, regionId ?? null, period);
  const ready = missingRequired(item, filters).length === 0;
  const data = useWidgetData(item.type, filters, ready).data;
  const skuName = data && "sku" in data ? data.sku.name : undefined;

  return (
    <Card
      aria-label={title}
      data-widget-id={widget.id}
      data-size={widget.size}
      data-columns={columns}
      className={cn("group/widget min-w-0", spanClass(columns))}
    >
      <CardHeader className="flex-nowrap items-start">
        <CardTitle className="min-w-0 break-words">{title}</CardTitle>
        <WidgetActions
          title={title}
          size={widget.size}
          sizes={item.sizes}
          isFirst={index === 0}
          isLast={index === count - 1}
          onMove={(direction) => editor.move(widget.id, direction)}
          onResize={(size) => editor.resize(widget.id, size)}
          onSettings={() => setSettingsOpen(true)}
          onRemove={() => editor.remove(widget.id)}
        />
      </CardHeader>
      <WidgetSummary
        item={item}
        filters={filters}
        data={data}
        ready={ready}
        pinned={hasPinnedWave(item, widget.filters)}
      />
      <WidgetBody item={item} filters={filters} onOpenSettings={() => setSettingsOpen(true)} />
      {settingsOpen ? (
        <WidgetSettingsDialog
          item={item}
          initial={{ size: widget.size, filters: widget.filters }}
          skuName={skuName}
          onClose={() => setSettingsOpen(false)}
          onSave={(settings) => editor.update(widget.id, settings)}
        />
      ) : null}
    </Card>
  );
}
