export const MINUTES_IN_HOUR = 60;
export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60_000;

/** Как часто обновляется кольцо времени до автоосвобождения маркета, мс. */
export const TIMER_TICK_MS = 10_000;

/** Пауза после последнего ввода, через которую строка сохраняется сама, мс (ТЗ §4: автосохранение). */
export const AUTOSAVE_DEBOUNCE_MS = 800;

/** Сколько цифр можно ввести в поле цены (до сотен миллионов сум). */
export const MAX_PRICE_DIGITS = 9;

/** Предел длины комментария оператора к строке. */
export const COMMENT_MAX_LENGTH = 500;

/** Подставляется вместо отсутствующего значения (цена ещё не внесена). */
export const EMPTY_VALUE = "—";

/** Сколько считать справочник механик промо свежим, мс (меняется в админке редко). */
export const PROMO_TYPES_STALE_MS = 30 * MS_PER_MINUTE;

/** Длинная сторона фото после сжатия на телефоне, px (ТЗ §12: ~1600 px). */
export const PHOTO_MAX_DIMENSION_PX = 1600;

/** Качество JPEG при сжатии фото (0–1). */
export const PHOTO_JPEG_QUALITY = 0.82;

/** Сколько отправленное фото хранится на телефоне для «Фото визита», мс (сутки). */
export const PHOTO_LOCAL_KEEP_MS = 24 * 60 * MS_PER_MINUTE;

/** Пауза перед повтором отправки очереди (строки, фото) после сбоя сети или сервера, мс. */
export const SYNC_RETRY_DELAY_MS = 15_000;

/** Разделитель частей мета-строки. */
export const META_SEPARATOR = " · ";
