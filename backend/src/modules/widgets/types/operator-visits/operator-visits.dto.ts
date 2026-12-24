import { z } from 'zod';
import {
  ANALYTICS_EXAMPLE,
  ChainRefSchema,
  NamedRefSchema,
} from '../../../analytics/dto/analytics-refs.dto';
import { RegionSchema } from '../../../regions/dto/region.dto';
import {
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  LimitField,
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const OperatorVisitsQuerySchema = withWaveRefinements(
  z.object({ ...WaveScopeFields, ...LimitField }),
);

export type OperatorVisitsQuery = z.infer<typeof OperatorVisitsQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const visitFields = {
  visits: count('Визитов (взятий маркета оператором).', 9),
  minutes: count(
    'Минут в маркете всего: от взятия до последней активности.',
    812,
  ),
};

const StoreVisitsSchema = z
  .object({
    store: NamedRefSchema.meta({ description: 'Маркет конкурента.' }),
    chain: ChainRefSchema,
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: ANALYTICS_EXAMPLE.regionId,
    }),
    operators: count('Разных операторов.', 2),
    ...visitFields,
  })
  .meta({ id: 'StoreVisits', description: 'Визиты в один маркет.' });

const RegionVisitsSchema = z
  .object({
    region: RegionSchema,
    stores: count('Маркетов с визитами.', 7),
    ...visitFields,
  })
  .meta({ id: 'RegionVisits', description: 'Визиты по региону.' });

export const OperatorVisitsWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.OperatorVisits),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    total_visits: count('Всего визитов в задания волны.', 27),
    regions: z.array(RegionVisitsSchema).meta({
      description: 'Регионы — по убыванию визитов.',
    }),
    stores: z.array(StoreVisitsSchema).meta({
      description: 'Маркеты с наибольшим числом визитов (до `limit`).',
    }),
  })
  .meta({
    id: 'OperatorVisitsWidget',
    description:
      '«Где собирали»: визиты операторов по маркетам и регионам за волну.',
  });

export type OperatorVisitsWidgetData = z.infer<
  typeof OperatorVisitsWidgetSchema
>;
