import { Card, CardHeader, CardTitle, cn } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRegion } from "@/entities/region";
import {
  effectiveFilters,
  missingRequired,
  SIZE_SPAN_CLASS,
  useWidgetData,
  WidgetBody,
} from "@/entities/widget";
import { WidgetSettingsDialog } from "@/features/configure-widget";
import type { LayoutWidget, WidgetCatalogItem } from "@/shared/api";
import type { LayoutEditor } from "../model/use-layout-editor";
import { WidgetSummary } from "./WidgetSummary";
import { WidgetToolbar } from "./WidgetToolbar";

interface WidgetCardProps {
  widget: LayoutWidget;
  item: WidgetCatalogItem;
  index: number;
  count: number;
  editing: boolean;
  editor: LayoutEditor;
}

/** Виджет на дашборде: заголовок, данные с состояниями и (в режиме «Настроить») действия. */
export function WidgetCard({ widget, item, index, count, editing, editor }: WidgetCardProps) {
  const { t } = useTranslation();
  const { regionId } = useRegion();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const title = t(`widgets.${widget.type}.title`);
  const filters = effectiveFilters(item, widget.filters, regionId ?? null);
  const ready = missingRequired(item, filters).length === 0;
  const data = useWidgetData(item.type, filters, ready).data;
  const skuName = data && "sku" in data ? data.sku.name : undefined;

  return (
    <Card
      aria-label={title}
      data-widget-id={widget.id}
      data-size={widget.size}
      className={cn("min-w-0", SIZE_SPAN_CLASS[widget.size], editing && "border-dashed border-ink")}
    >
      <CardHeader>
        <CardTitle className="min-w-0 break-words">{title}</CardTitle>
        {editing ? (
          <WidgetToolbar
            title={title}
            size={widget.size}
            sizes={item.sizes}
            isFirst={index === 0}
            isLast={index === count - 1}
            onMove={(direction) => editor.move(widget.id, direction)}
            onResize={(size) => editor.update(widget.id, { size })}
            onSettings={() => setSettingsOpen(true)}
            onRemove={() => editor.remove(widget.id)}
          />
        ) : null}
      </CardHeader>
      <WidgetSummary item={item} filters={filters} data={data} ready={ready} />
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
