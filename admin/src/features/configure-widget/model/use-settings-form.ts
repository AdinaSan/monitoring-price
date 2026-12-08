import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { cleanFilters, missingRequired } from "@/entities/widget";
import {
  WIDGET_SIZES,
  type WidgetCatalogItem,
  type WidgetFilters,
  type WidgetSize,
} from "@/shared/api";

export interface WidgetSettings {
  size: WidgetSize;
  filters: WidgetFilters;
}

const filtersSchema = z.custom<WidgetFilters>(
  (value) => typeof value === "object" && value !== null,
);

/** Схема настроек: размер из допустимых для типа, обязательные фильтры (SKU) заданы. */
function settingsSchema(item: WidgetCatalogItem, requiredMessage: string) {
  return z
    .object({ size: z.enum(WIDGET_SIZES), filters: filtersSchema })
    .superRefine((value, ctx) => {
      if (!item.sizes.includes(value.size)) {
        ctx.addIssue({ code: "custom", path: ["size"], message: requiredMessage });
      }
      for (const key of missingRequired(item, value.filters)) {
        ctx.addIssue({ code: "custom", path: ["filters", key], message: requiredMessage });
      }
    });
}

/** Форма настроек виджета (react-hook-form + zod); на выходе фильтры очищены под тип. */
export function useWidgetSettingsForm(
  item: WidgetCatalogItem,
  initial: WidgetSettings,
  requiredMessage: string,
) {
  const schema = useMemo(() => settingsSchema(item, requiredMessage), [item, requiredMessage]);
  const form = useForm<WidgetSettings>({ resolver: zodResolver(schema), defaultValues: initial });
  const toSaved = (values: WidgetSettings): WidgetSettings => ({
    size: values.size,
    filters: cleanFilters(item, values.filters),
  });
  return { form, toSaved };
}
