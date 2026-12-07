import { z } from 'zod';
import { Locale } from '../../../common/constants/locale.constants';

export const UpdateMeRequestSchema = z
  .object({
    language: z.enum(Locale).optional().meta({
      description: 'Язык интерфейса и писем: `ru`, `uz` (латиница), `en`.',
      example: Locale.Uz,
    }),
  })
  .meta({
    id: 'UpdateMeRequest',
    description:
      'Изменения в своём профиле: язык интерфейса. Подписки на письма — `GET/PUT /admin/me/email-subscriptions`. ФИО, почту, роль и регионы меняет суперадмин через `PATCH /admin/users/{id}`.',
  });

export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;
