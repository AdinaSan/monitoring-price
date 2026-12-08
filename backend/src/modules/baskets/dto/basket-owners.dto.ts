import { z } from 'zod';
import { UserRole } from '../../../common/enums';
import { BASKET_EXAMPLE } from './baskets.examples';

export const BasketOwnerCandidateSchema = z
  .object({
    id: z.uuid().meta({
      description: 'Id сотрудника — значение `owner_id` корзины.',
      example: BASKET_EXAMPLE.owner.id,
    }),
    full_name: z
      .string()
      .meta({ description: 'ФИО.', example: BASKET_EXAMPLE.owner.full_name }),
    role: z.enum(UserRole).meta({
      description:
        'Роль сотрудника офиса: `manager`, `approver` или `super` (суперадмин).',
      example: UserRole.Super,
    }),
  })
  .meta({
    id: 'BasketOwnerCandidate',
    description: 'Сотрудник офиса, которого можно назначить ответственным.',
  });

export const BasketOwnerCandidateListSchema = z
  .object({
    items: z.array(BasketOwnerCandidateSchema).meta({
      description:
        'Действующие сотрудники офиса (не в архиве, не отключены) по алфавиту ФИО.',
    }),
  })
  .meta({
    id: 'BasketOwnerCandidateList',
    description: 'Кандидаты в ответственные за корзину.',
  });
export type BasketOwnerCandidateList = z.infer<
  typeof BasketOwnerCandidateListSchema
>;

export const BASKET_OWNER_CANDIDATES_EXAMPLE = {
  items: [{ ...BASKET_EXAMPLE.owner, role: UserRole.Super }],
} as const;
