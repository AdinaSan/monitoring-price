import { z } from 'zod';
import {
  PersonRefSchema,
  percentOf,
} from '../../../dashboard/dto/dashboard-common.dto';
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

export const InputQualityQuerySchema = withWaveRefinements(
  z.object({ ...WaveScopeFields, ...LimitField }),
);

export type InputQualityQuery = z.infer<typeof InputQualityQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const qualityFields = {
  rows: count('Отмечено строк.', 560),
  with_warnings: count(
    'Строк с предупреждением (отличие от прошлой цены, лишний ноль, 2× от нашей цены).',
    11,
  ),
  returned: count('Строк, возвращённых на доработку.', 4),
  corrected: count('Строк, где офис поправил цену при проверке.', 3),
  errors: count('Строк с возвратом или правкой (без двойного счёта).', 6),
  warning_percent: percentOf('Доля строк с предупреждением, % (до 0,1).', 2),
  error_percent: percentOf(
    'Доля ошибок: строки с возвратом или правкой от отмеченных, % (до 0,1).',
    1.1,
  ),
};

export const InputQualityTotalSchema = z.object(qualityFields).meta({
  id: 'InputQualityTotal',
  description: 'Качество ввода по всем операторам волны.',
});

const OperatorQualitySchema = z
  .object({ operator: PersonRefSchema, ...qualityFields })
  .meta({ id: 'OperatorQuality', description: 'Качество ввода оператора.' });

export const InputQualityWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.InputQuality),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    total: InputQualityTotalSchema,
    operators: z.array(OperatorQualitySchema).meta({
      description:
        'Операторы с отмеченными строками: больше доля ошибок — выше, затем доля предупреждений (до `limit`).',
    }),
  })
  .meta({
    id: 'InputQualityWidget',
    description:
      '«Качество ввода»: возвраты на доработку, правки офиса и предупреждения по операторам за волну.',
  });

export type InputQualityWidgetData = z.infer<typeof InputQualityWidgetSchema>;
