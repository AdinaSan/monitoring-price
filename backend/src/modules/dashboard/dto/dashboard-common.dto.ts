import { z } from 'zod';
import { ChainKind, MetricFormat } from '../../../common/enums';
import { MetricNameSchema } from '../../metrics/dto/metric.dto';

/** Пример id для схем дашборда. */
export const DASHBOARD_EXAMPLE = {
  taskId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5b10',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c20',
  basketId: '019a8d2e-4c10-7f00-8000-0000000000b1',
  operatorId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  rowId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d30',
  regionId: '0194a1b2-0000-7000-8000-000000000001',
  waveId: '019a8d2e-4c10-7f00-8000-000000000051',
} as const;

export const StoreRefSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id маркета.', example: DASHBOARD_EXAMPLE.storeId }),
    name: z
      .string()
      .meta({ description: 'Название маркета.', example: 'Makro Чиланзар' }),
    chain_name: z
      .string()
      .meta({ description: 'Сеть или базар.', example: 'Makro' }),
    kind: z.enum(ChainKind).meta({
      description: '`chain` — сеть, `bazaar` — базар.',
      example: ChainKind.Chain,
    }),
  })
  .meta({ id: 'DashboardStoreRef', description: 'Маркет конкурента.' });

export type StoreRef = z.infer<typeof StoreRefSchema>;

/** Маркет из выборки (`stores` + `chains`) → ответ API. */
export function storeRef(store: {
  id: string;
  name: string;
  chainName: string;
  kind: ChainKind;
}): StoreRef {
  return {
    id: store.id,
    name: store.name,
    chain_name: store.chainName,
    kind: store.kind,
  };
}

export const BasketRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id корзины.',
      example: DASHBOARD_EXAMPLE.basketId,
    }),
    code: z.string().meta({ description: 'Код корзины.', example: 'KVI' }),
    name: z.string().meta({ description: 'Название корзины.', example: 'KVI' }),
  })
  .meta({ id: 'DashboardBasketRef', description: 'Корзина.' });

export const PersonRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id оператора.',
      example: DASHBOARD_EXAMPLE.operatorId,
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Дилноза Юсупова' }),
  })
  .meta({ id: 'DashboardPersonRef', description: 'Оператор (кратко).' });

export const MetricValueSchema = z
  .object({
    code: z
      .string()
      .meta({ description: 'Код метрики справочника.', example: 'coverage' }),
    name: MetricNameSchema,
    format: z.enum(MetricFormat).meta({
      description:
        'Формат показа: `percent` — доля (0,85 → 85 %), `number`, `sum` — сумы.',
      example: MetricFormat.Percent,
    }),
    decimals: z
      .int()
      .min(0)
      .meta({ description: 'Знаков после запятой при показе.', example: 0 }),
    version: z.int().min(1).meta({
      description: 'Версия формулы, по которой посчитано значение.',
      example: 1,
    }),
    value: z.number().nullable().meta({
      description:
        'Значение по формуле справочника «Метрики и формулы» (BE-5.18); `null` — не считается (нет строк, деление на ноль, `NA()`).',
      example: 0.85,
    }),
  })
  .meta({
    id: 'DashboardMetricValue',
    description:
      'Метрика из справочника (`GET /admin/metrics`) и её значение: формула не зашита в код, офис меняет её в настройках.',
  });

export type MetricValue = z.infer<typeof MetricValueSchema>;

export const countOf = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

export const percentOf = (description: string, example: number) =>
  z.number().min(0).max(100).nullable().meta({ description, example });
