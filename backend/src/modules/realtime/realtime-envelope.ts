import { z } from 'zod';
import { RealtimeEventName } from './realtime.constants';

/**
 * Событие SSE с адресатами — одно на доменное событие. Адресаты вычисляются на инстансе-
 * источнике (один запрос в БД), поэтому по Redis pub/sub конверт идёт готовым.
 */
export const RealtimeEnvelopeSchema = z.object({
  event: z.enum(RealtimeEventName),
  data: z.record(z.string(), z.unknown()),
  audience: z.object({
    /** Регион задания — фильтр офиса. */
    regionId: z.string(),
    /** Маркет без назначения офисом (свободный или взят сам): блокировки видит весь регион. */
    freeTask: z.boolean(),
    /** Операторы, которых событие касается лично (назначенный, держатель блокировки). */
    operatorIds: z.array(z.string()),
  }),
});

export type RealtimeEnvelope = z.infer<typeof RealtimeEnvelopeSchema>;

/** Сообщение в канале Redis pub/sub: конверт и инстанс-источник (свои сообщения не дублируются). */
export const PubSubMessageSchema = z.object({
  origin: z.string(),
  envelope: RealtimeEnvelopeSchema,
});

export type PubSubMessage = z.infer<typeof PubSubMessageSchema>;
