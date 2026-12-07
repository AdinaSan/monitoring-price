import { Injectable } from '@nestjs/common';

/**
 * Источник текущего времени. Сервисы берут время только отсюда, а не из `new Date()`:
 * в тестах часы подменяются, и сроки (блокировка входа, истечение сессии) проверяются без ожидания.
 */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

/** Момент через `ms` миллисекунд после `from`. */
export function addMs(from: Date, ms: number): Date {
  return new Date(from.getTime() + ms);
}
