import { z } from 'zod';

export const LOCATION_LIMITS = {
  NAME_MAX_LENGTH: 120,
  ADDRESS_MAX_LENGTH: 300,
  SEARCH_MAX_LENGTH: 100,
  CODE_MIN_LENGTH: 2,
  CODE_MAX_LENGTH: 16,
} as const;

/** Обязательное название: без пробелов по краям, не пустое. */
export const nameField = (description: string, example: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(LOCATION_LIMITS.NAME_MAX_LENGTH)
    .meta({ description, example });

export const addressField = (example: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(LOCATION_LIMITS.ADDRESS_MAX_LENGTH)
    .meta({
      description: `Адрес, до ${LOCATION_LIMITS.ADDRESS_MAX_LENGTH} символов.`,
      example,
    });

export const searchField = (description: string, example: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(LOCATION_LIMITS.SEARCH_MAX_LENGTH)
    .optional()
    .meta({ description, example });

export const archivedAtSchema = z.iso
  .datetime({ offset: true })
  .nullable()
  .meta({
    description: 'Момент архивации (ISO 8601); `null` — запись действует.',
    example: null,
  });

/** Query-флаг `true`/`false`. */
export const booleanQuery = (description: string) =>
  z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional()
    .meta({ description, example: 'true' });

/** Тело PATCH: хотя бы одно поле. */
export const hasAnyField = (value: Record<string, unknown>): boolean =>
  Object.values(value).some((field) => field !== undefined);

export const EMPTY_PATCH_MESSAGE = 'At least one field is required';

export function isoOrNull(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}
