import { WIDGET_CATALOG } from '../catalog/widget-catalog';
import type { WidgetSize, WidgetType } from '../widget.enums';
import {
  FILTER_KEYS,
  type WidgetFilterKey,
  type WidgetFilters,
} from './dto/widget-filters.dto';

/** Нарушение правила раскладки: путь внутри виджета и машинное сообщение. */
export interface LayoutIssue {
  path: (string | number)[];
  message: string;
}

export interface LayoutWidgetInput {
  type: WidgetType;
  size: WidgetSize;
  filters: WidgetFilters;
}

/** Ключи `filters`, которые разрешает тип виджета (по каталогу). */
export function allowedFilterKeys(type: WidgetType): Set<WidgetFilterKey> {
  return new Set(
    WIDGET_CATALOG[type].filters.flatMap((filter) => FILTER_KEYS[filter.key]),
  );
}

const ALL_FILTER_KEYS: readonly WidgetFilterKey[] =
  Object.values(FILTER_KEYS).flat();

function definedKeys(filters: WidgetFilters): WidgetFilterKey[] {
  return ALL_FILTER_KEYS.filter((key) => filters[key] !== undefined);
}

/**
 * Правила виджета раскладки (BE-7.04) по каталогу: размер из допустимых, фильтры — только свои,
 * обязательные заданы, неделя — парой `iso_year` + `number` и не вместе с `wave_id`.
 */
export function layoutWidgetIssues(widget: LayoutWidgetInput): LayoutIssue[] {
  const definition = WIDGET_CATALOG[widget.type];
  const issues: LayoutIssue[] = [];
  if (!definition.sizes.includes(widget.size)) {
    issues.push({
      path: ['size'],
      message: 'size is not allowed for this widget type',
    });
  }
  const allowed = allowedFilterKeys(widget.type);
  const keys = definedKeys(widget.filters);
  for (const key of keys) {
    if (!allowed.has(key)) {
      issues.push({
        path: ['filters', key],
        message: 'filter is not supported by this widget type',
      });
    }
  }
  for (const filter of definition.filters) {
    const required = filter.required ? FILTER_KEYS[filter.key] : [];
    for (const key of required) {
      if (!keys.includes(key)) {
        issues.push({ path: ['filters', key], message: 'filter is required' });
      }
    }
  }
  const { iso_year: isoYear, number, wave_id: waveId } = widget.filters;
  if ((isoYear === undefined) !== (number === undefined)) {
    issues.push({
      path: ['filters', 'number'],
      message: 'iso_year and number go together',
    });
  }
  if (waveId !== undefined && isoYear !== undefined) {
    issues.push({
      path: ['filters', 'wave_id'],
      message: 'wave_id excludes iso_year and number',
    });
  }
  return issues;
}
