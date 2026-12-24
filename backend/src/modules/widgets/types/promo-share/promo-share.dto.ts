import { z } from 'zod';
import { ChainRefSchema } from '../../../analytics/dto/analytics-refs.dto';
import { percentOf } from '../../../dashboard/dto/dashboard-common.dto';
import {
  WidgetWaveField,
  widgetTypeField,
  EmptyReasonField,
} from '../../dto/widget-common.dto';
import {
  WaveScopeFields,
  withWaveRefinements,
} from '../../dto/widget-query.dto';
import { WidgetType } from '../../widget.enums';

export const PromoShareQuerySchema = withWaveRefinements(
  z.object({ ...WaveScopeFields }),
);

export type PromoShareQuery = z.infer<typeof PromoShareQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const shareFields = {
  rows: count('Позиций (SKU в маркете) с ценой.', 240),
  promo_rows: count('Из них по акции.', 34),
  share_percent: percentOf(
    'Доля промо, % (до 0,1); `null` — позиций нет.',
    14.2,
  ),
};

export const PromoShareTotalSchema = z
  .object(shareFields)
  .meta({ id: 'PromoShareTotal', description: 'Доля промо по всем сетям.' });

const ChainPromoShareSchema = z
  .object({ chain: ChainRefSchema, ...shareFields })
  .meta({ id: 'ChainPromoShare', description: 'Доля промо в одной сети.' });

export const PromoShareWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.PromoShare),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    total: PromoShareTotalSchema,
    chains: z.array(ChainPromoShareSchema).meta({
      description: 'Сети — по убыванию доли промо.',
    }),
  })
  .meta({
    id: 'PromoShareWidget',
    description: '«Доля промо»: сколько позиций было по акции, по сетям.',
  });

export type PromoShareWidgetData = z.infer<typeof PromoShareWidgetSchema>;
