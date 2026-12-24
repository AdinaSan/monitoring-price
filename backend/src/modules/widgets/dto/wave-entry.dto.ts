import { z } from 'zod';
import { WAVE_WEEK_EXAMPLE } from '../../wave-weeks/dto/wave-week.dto';

/** Какой сбор описывает элемент: в одной неделе у корзины их может быть несколько. */
export const WaveEntryFields = {
  wave_id: z.uuid().meta({
    description: 'Id сбора (волны); уникален среди элементов списка.',
    example: WAVE_WEEK_EXAMPLE.waveId,
  }),
  starts_at: z.iso.datetime({ offset: true }).meta({
    description: 'Старт сбора.',
    example: '2026-12-20T19:00:00.000Z',
  }),
  ends_at: z.iso.datetime({ offset: true }).meta({
    description:
      'Срок сбора (не включительно): полночь после последнего дня сбора.',
    example: '2026-12-23T19:00:00.000Z',
  }),
} as const;

export function waveEntry(wave: { id: string; startsAt: Date; endsAt: Date }) {
  return {
    wave_id: wave.id,
    starts_at: wave.startsAt.toISOString(),
    ends_at: wave.endsAt.toISOString(),
  };
}
