import { z } from 'zod';
import { MarketStatus } from '../../../common/enums';
import { WaveWeekSchema } from '../../wave-weeks/dto/wave-week.dto';
import {
  countOf,
  DASHBOARD_EXAMPLE,
  PersonRefSchema,
  StoreRefSchema,
} from './dashboard-common.dto';

export const MatrixCellSchema = z
  .object({
    wave_id: z.uuid().meta({
      description:
        'Колонка матрицы: волна из `wave.waves[].id`. У корзины в неделе может быть несколько волн, поэтому ячейку ищут по волне, а не по корзине.',
      example: DASHBOARD_EXAMPLE.waveId,
    }),
    basket_id: z.uuid().meta({
      description: 'Корзина волны (`wave.waves[].basket`).',
      example: DASHBOARD_EXAMPLE.basketId,
    }),
    task_id: z.uuid().meta({
      description:
        'Задание (маркет × корзина) — для перехода в проверку и снятия блокировки.',
      example: DASHBOARD_EXAMPLE.taskId,
    }),
    status: z.enum(MarketStatus).meta({
      description:
        'Статус маркета в волне: `not_started`, `in_progress`, `collected`, `rework`, `approved`, `not_collected` (срок истёк, никто не взял).',
      example: MarketStatus.Collected,
    }),
    operator: PersonRefSchema.nullable().meta({
      description: 'Назначенный оператор; `null` — свободный маркет.',
    }),
    rows_total: countOf('Строк в задании.', 40),
    rows_marked: countOf('Отмечено оператором.', 38),
  })
  .meta({ id: 'DashboardMatrixCell', description: 'Ячейка матрицы.' });

export const MatrixRowSchema = z
  .object({
    store: StoreRefSchema,
    region_id: z.uuid().meta({
      description: 'Регион маркета.',
      example: DASHBOARD_EXAMPLE.regionId,
    }),
    cells: z.array(MatrixCellSchema).meta({
      description:
        'Ячейки по волнам, где у маркета есть задание (по коду корзины, затем по старту волны); волны без задания у маркета опущены («—»).',
    }),
  })
  .meta({ id: 'DashboardMatrixRow', description: 'Строка матрицы — маркет.' });

export const DashboardMatrixSchema = z
  .object({
    wave: WaveWeekSchema.nullable().meta({
      description:
        'Выбранная неделя; колонки — `wave.waves[]`, по одной на волну (по коду корзины, затем по старту). `null` — волн нет.',
    }),
    items: z.array(MatrixRowSchema).meta({
      description: 'Маркеты по сети и названию.',
    }),
  })
  .meta({
    id: 'DashboardMatrix',
    description:
      '«Матрица покрытия»: маркеты × волны корзин недели со статусом маркета в волне.',
  });

export type DashboardMatrix = z.infer<typeof DashboardMatrixSchema>;
export type MatrixRow = z.infer<typeof MatrixRowSchema>;
