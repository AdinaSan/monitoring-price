import { z } from 'zod';

export const BotStatusSchema = z
  .object({
    online: z.boolean().meta({
      description:
        'Бот в сети: последний heartbeat был не раньше `threshold_seconds` секунд назад. Ни одного heartbeat — false.',
      example: true,
    }),
    last_seen_at: z.iso.datetime({ offset: true }).nullable().meta({
      description:
        'Момент последнего heartbeat бота (ISO 8601, UTC); null — бот ещё ни разу не выходил на связь.',
      example: '2026-12-07T10:00:00.000Z',
    }),
    threshold_seconds: z.number().int().positive().meta({
      description:
        'Порог, секунд: сколько прошло с последнего heartbeat, чтобы считать бота не в сети (`BOT_ONLINE_THRESHOLD_SECONDS`).',
      example: 180,
    }),
  })
  .meta({ id: 'BotStatus' });

export type BotStatus = z.infer<typeof BotStatusSchema>;
