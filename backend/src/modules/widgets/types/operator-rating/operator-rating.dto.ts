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
import { OperatorRatingSort, WidgetType } from '../../widget.enums';

export const OperatorRatingQuerySchema = withWaveRefinements(
  z.object({
    ...WaveScopeFields,
    ...LimitField,
    sort: z.enum(OperatorRatingSort).default(OperatorRatingSort.Rows).meta({
      description:
        'Показатель рейтинга: `rows` — больше проверено SKU (по умолчанию), `stores` — больше маркетов, `speed` — меньше минут на визит, `quality` — меньше доля ошибок. При равенстве — по ФИО.',
      example: OperatorRatingSort.Rows,
    }),
  }),
);

export type OperatorRatingQuery = z.infer<typeof OperatorRatingQuerySchema>;

const count = (description: string, example: number) =>
  z.int().min(0).meta({ description, example });

const OperatorScoreSchema = z
  .object({
    operator: PersonRefSchema,
    rows: count('Отмечено строк (SKU) в маркетах волны.', 560),
    stores: count('Маркетов (заданий), где оператор отмечал строки.', 6),
    visits: count('Визитов (взятий маркета) в задания волны.', 7),
    average_visit_minutes: z.int().min(0).nullable().meta({
      description:
        'Среднее время визита, мин: от взятия маркета до последней активности; `null` — визитов нет.',
      example: 108,
    }),
    warning_percent: percentOf(
      'Доля строк с предупреждением («Внимание»), % (до 0,1).',
      2,
    ),
    error_percent: percentOf(
      'Доля строк, возвращённых на доработку или поправленных офисом, % (до 0,1).',
      1.4,
    ),
  })
  .meta({ id: 'OperatorScore', description: 'Оператор в рейтинге.' });

export const OperatorRatingWidgetSchema = z
  .object({
    type: widgetTypeField(WidgetType.OperatorRating),
    empty_reason: EmptyReasonField,
    wave: WidgetWaveField,
    sort: z.enum(OperatorRatingSort).meta({
      description: 'Показатель, по которому отсортирован рейтинг.',
      example: OperatorRatingSort.Rows,
    }),
    operators: z.array(OperatorScoreSchema).meta({
      description: 'Операторы по показателю `sort` (до `limit`).',
    }),
  })
  .meta({
    id: 'OperatorRatingWidget',
    description:
      '«Рейтинг операторов»: кто сколько собрал, как быстро и с каким качеством — задания волны в своих регионах.',
  });

export type OperatorRatingWidgetData = z.infer<
  typeof OperatorRatingWidgetSchema
>;
