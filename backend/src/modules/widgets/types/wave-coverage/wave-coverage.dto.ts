import { z } from 'zod';
import {
  BasketRefSchema,
  percentOf,
} from '../../../dashboard/dto/dashboard-common.dto';
import { WaveStatusCountsSchema } from '../../../waves/dto/wave.dto';
import { WidgetWaveField, widgetTypeField } from '../../dto/widget-common.dto';
import {
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const WaveCoverageQuerySchema = withWaveRefinements(
  z.object({ ...WaveScopeFields }),
);

export type WaveCoverageQuery = z.infer<typeof WaveCoverageQuerySchema>;

const coverageFields = {
  tasks: WaveStatusCountsSchema,
  collected_percent: percentOf(
    'Собрано, %: маркеты «Собрано», «На доработке» и «Утверждено» от всех (до 0,1); `null` — заданий нет.',
    66.7,
  ),
  approved_percent: percentOf(
    'Утверждено, % от всех заданий (до 0,1); `null` — заданий нет.',
    42.9,
  ),
};

const BasketCoverageSchema = z
  .object({ basket: BasketRefSchema, ...coverageFields })
  .meta({ id: 'BasketCoverage', description: 'Покрытие волны одной корзины.' });

export const WaveCoverageWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.WaveCoverage),
    wave: WidgetWaveField,
    ...coverageFields,
    stores: z.int().min(0).meta({
      description:
        'Разных маркетов в заданиях («из 21 маркета»): маркет в нескольких корзинах — один раз.',
      example: 21,
    }),
    baskets: z.array(BasketCoverageSchema).meta({
      description: 'По корзинам недели (по коду корзины).',
    }),
  })
  .meta({
    id: 'WaveCoverageWidget',
    description:
      '«Покрытие волны»: сколько маркетов собрано и утверждено, по статусам и корзинам.',
  });

export type WaveCoverageWidgetData = z.infer<typeof WaveCoverageWidgetSchema>;
