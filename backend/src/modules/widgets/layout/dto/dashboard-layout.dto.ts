import { z } from 'zod';
import {
  WidgetSizeSchema,
  WidgetTypeSchema,
} from '../../catalog/widget-catalog.dto';
import { layoutWidgetIssues } from '../widget-layout-rules';
import { WidgetFiltersSchema } from './widget-filters.dto';

/** Ограничения раскладки: сколько виджетов и длина id виджета. */
export const LAYOUT_LIMITS = { maxWidgets: 24, idMaxLength: 64 } as const;

export const LayoutWidgetSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(LAYOUT_LIMITS.idMaxLength)
      .meta({
        description: `Id виджета в раскладке (задаёт админка, уникален в раскладке, до ${LAYOUT_LIMITS.idMaxLength} символов): ключ для перетаскивания и правки.`,
        example: 'w-top-risers',
      }),
    type: WidgetTypeSchema,
    size: WidgetSizeSchema,
    filters: WidgetFiltersSchema,
  })
  .superRefine((widget, context) => {
    for (const issue of layoutWidgetIssues(widget)) {
      context.addIssue({
        code: 'custom',
        path: issue.path,
        message: issue.message,
      });
    }
  })
  .meta({
    id: 'LayoutWidget',
    description:
      'Виджет на дашборде: тип, размер (из `sizes` каталога) и фильтры (из `filters` каталога). Порядок — порядок в массиве `widgets`.',
  });

export type LayoutWidget = z.infer<typeof LayoutWidgetSchema>;

const widgetsField = z
  .array(LayoutWidgetSchema)
  .max(LAYOUT_LIMITS.maxWidgets)
  .refine(
    (widgets) =>
      new Set(widgets.map((widget) => widget.id)).size === widgets.length,
    { error: 'widget ids must be unique' },
  )
  .meta({
    description: `Виджеты по порядку показа (сверху вниз, слева направо), до ${LAYOUT_LIMITS.maxWidgets}. Пустой массив — пустой дашборд.`,
  });

export const SaveDashboardLayoutSchema = z
  .object({ widgets: widgetsField })
  .meta({
    id: 'SaveDashboardLayout',
    description:
      'Новая раскладка дашборда текущего пользователя (заменяет прежнюю целиком).',
  });

export type SaveDashboardLayout = z.infer<typeof SaveDashboardLayoutSchema>;

export const DashboardLayoutSchema = z
  .object({
    widgets: z.array(LayoutWidgetSchema).meta({
      description: 'Виджеты по порядку показа.',
    }),
    is_default: z.boolean().meta({
      description:
        '`true` — пользователь раскладку не сохранял, показана раскладка по умолчанию для его роли.',
      example: false,
    }),
    updated_at: z.iso.datetime({ offset: true }).nullable().meta({
      description:
        'Когда раскладку сохранили; `null` — раскладка по умолчанию.',
      example: '2026-12-15T07:00:00.000Z',
    }),
  })
  .meta({
    id: 'DashboardLayout',
    description: 'Раскладка дашборда текущего пользователя (BE-7.04).',
  });

export type DashboardLayout = z.infer<typeof DashboardLayoutSchema>;
