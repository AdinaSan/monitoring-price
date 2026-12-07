import { z } from 'zod';
import {
  PaginationQuerySchema,
  paginatedResponseSchema,
} from '../../../common/dto/pagination.dto';
import { ChainKind, UserStatus } from '../../../common/enums';
import { RegionSchema } from '../../regions/dto/region.dto';
import { AssignmentKindSchema } from '../../waves/dto/wave-task.dto';
import { MarketStatusSchema } from '../../waves/dto/wave.dto';

const datetime = () => z.iso.datetime({ offset: true });

export const ASSIGNMENT_EXAMPLE = {
  id: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e01',
  storeId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c04',
  chainId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5c03',
  operatorId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b',
  taskId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d02',
  waveId: '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5d01',
} as const;

const OperatorRefSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id оператора.',
      example: ASSIGNMENT_EXAMPLE.operatorId,
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: 'Дилноза Юсупова' }),
  })
  .meta({ id: 'OperatorRef', description: 'Оператор (кратко).' });

export const StoreAssignmentSchema = z
  .object({
    id: z
      .uuid()
      .meta({ description: 'Id закрепления.', example: ASSIGNMENT_EXAMPLE.id }),
    store: z
      .object({
        id: z.uuid().meta({
          description: 'Id маркета.',
          example: ASSIGNMENT_EXAMPLE.storeId,
        }),
        name: z
          .string()
          .meta({ description: 'Маркет.', example: 'Makro — Ташкент' }),
        chain: z
          .object({
            id: z.uuid().meta({
              description: 'Id сети.',
              example: ASSIGNMENT_EXAMPLE.chainId,
            }),
            name: z.string().meta({ description: 'Сеть.', example: 'Makro' }),
            kind: z.enum(ChainKind).meta({
              description: '`chain` / `bazaar`.',
              example: ChainKind.Chain,
            }),
          })
          .meta({ description: 'Сеть маркета.' }),
      })
      .meta({ description: 'Маркет.' }),
    region: RegionSchema.meta({ description: 'Регион маркета.' }),
    operator: OperatorRefSchema.extend({
      status: z.enum(UserStatus).meta({
        description:
          'Статус оператора: `disabled` — отключён, в новые волны не назначается (маркет будет свободным).',
        example: UserStatus.Active,
      }),
    }).meta({ description: 'Постоянный оператор маркета.' }),
    created_at: datetime().meta({
      description: 'С какого момента действует.',
      example: '2026-12-01T09:00:00.000Z',
    }),
  })
  .meta({
    id: 'StoreAssignment',
    description:
      'Постоянное закрепление «маркет → оператор» (Q-06): применяется к каждой новой волне.',
  });

export type StoreAssignment = z.infer<typeof StoreAssignmentSchema>;

export const StoreAssignmentPageSchema = paginatedResponseSchema(
  StoreAssignmentSchema,
  'StoreAssignmentPage',
);

export const ListAssignmentsQuerySchema = PaginationQuerySchema.extend({
  region_id: z.uuid().optional().meta({
    description: 'Регион маркета. Чужой регион менеджера даёт пустой список.',
    example: '0194a1b2-0000-7000-8000-000000000001',
  }),
  operator_id: z
    .uuid()
    .optional()
    .meta({ description: 'Оператор.', example: ASSIGNMENT_EXAMPLE.operatorId }),
  chain_id: z.uuid().optional().meta({
    description: 'Сеть маркета.',
    example: ASSIGNMENT_EXAMPLE.chainId,
  }),
});

export type ListAssignmentsQuery = z.infer<typeof ListAssignmentsQuerySchema>;

const ApplyToActiveWavesSchema = z.boolean().default(false).meta({
  description:
    '`true` — перенести изменение и на «Не начатые» задания маркета в активных волнах (свободные и назначенные постоянно; разовые не трогаются). По умолчанию — только со следующей волны.',
  example: false,
});

export const PutStoreAssignmentRequestSchema = z
  .object({
    operator_id: z.uuid().meta({
      description:
        'Оператор (`active` или `invited`), работающий в регионе маркета. Прежнее закрепление маркета снимается (один оператор на маркет, Q-30).',
      example: ASSIGNMENT_EXAMPLE.operatorId,
    }),
    apply_to_active_waves: ApplyToActiveWavesSchema,
  })
  .meta({
    id: 'PutStoreAssignmentRequest',
    description: 'Закрепить оператора за маркетом.',
  });

export type PutStoreAssignmentRequest = z.infer<
  typeof PutStoreAssignmentRequestSchema
>;

export const DeleteStoreAssignmentQuerySchema = z.object({
  apply_to_active_waves: z.stringbool().default(false).meta({
    description:
      '`true` — освободить и «Не начатые» задания маркета в активных волнах (назначенные постоянно).',
    example: false,
  }),
});

export type DeleteStoreAssignmentQuery = z.infer<
  typeof DeleteStoreAssignmentQuerySchema
>;

export const StoreAssignmentChangeSchema = z
  .object({
    assignment: StoreAssignmentSchema.nullable().meta({
      description: 'Действующее закрепление; `null` — снято.',
    }),
    applied_to_tasks: z.int().min(0).meta({
      description:
        'Сколько заданий активных волн изменено (`apply_to_active_waves`).',
      example: 0,
    }),
  })
  .meta({
    id: 'StoreAssignmentChange',
    description: 'Итог изменения постоянного закрепления.',
  });

export type StoreAssignmentChange = z.infer<typeof StoreAssignmentChangeSchema>;

export const PutTaskAssignmentRequestSchema = z
  .object({
    operator_id: z.uuid().meta({
      description:
        'Оператор на эту волну (`active` или `invited`, в регионе маркета). Перекрывает постоянное закрепление только для этого задания.',
      example: ASSIGNMENT_EXAMPLE.operatorId,
    }),
  })
  .meta({
    id: 'PutTaskAssignmentRequest',
    description: 'Разовое назначение на задание волны.',
  });

export type PutTaskAssignmentRequest = z.infer<
  typeof PutTaskAssignmentRequestSchema
>;

export const TaskAssignmentSchema = z
  .object({
    task_id: z
      .uuid()
      .meta({ description: 'Id задания.', example: ASSIGNMENT_EXAMPLE.taskId }),
    wave_id: z
      .uuid()
      .meta({ description: 'Id волны.', example: ASSIGNMENT_EXAMPLE.waveId }),
    store_id: z.uuid().meta({
      description: 'Id маркета.',
      example: ASSIGNMENT_EXAMPLE.storeId,
    }),
    status: MarketStatusSchema,
    operator: OperatorRefSchema.nullable().meta({
      description: 'Назначенный оператор; `null` — свободный маркет.',
    }),
    assignment_kind: AssignmentKindSchema.nullable().meta({
      description: 'Вид назначения; `null` — не назначен.',
    }),
    version: z
      .int()
      .positive()
      .meta({ description: 'Версия задания.', example: 1 }),
  })
  .meta({ id: 'TaskAssignment', description: 'Назначение задания волны.' });

export type TaskAssignment = z.infer<typeof TaskAssignmentSchema>;

export const StoreIdParamSchema = z
  .uuid()
  .meta({ description: 'Id маркета.', example: ASSIGNMENT_EXAMPLE.storeId });
export const TaskIdParamSchema = z
  .uuid()
  .meta({ description: 'Id задания.', example: ASSIGNMENT_EXAMPLE.taskId });
