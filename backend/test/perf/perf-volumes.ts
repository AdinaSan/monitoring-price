/**
 * Объёмы профилирования (ТЗ §12 «Нагрузка»): до 50 операторов, до 5 000 SKU в справочнике,
 * до 300 SKU в корзине; ~50 маркетов, история волн. Переопределяются переменными окружения
 * `PERF_*` — например, `PERF_PAST_WAVES=52` (год истории) для оценки роста.
 */
export interface PerfVolumes {
  stores: number;
  skus: number;
  categories: number;
  basketSize: number;
  operators: number;
  /** Закрытых (утверждённых) волн до текущей. */
  pastWaves: number;
  photosPerTask: number;
  /** Повторов каждого сценария: медиана и максимум по ним. */
  iterations: number;
}

const DEFAULTS: PerfVolumes = {
  stores: 50,
  skus: 5_000,
  categories: 50,
  basketSize: 300,
  operators: 50,
  pastWaves: 12,
  photosPerTask: 10,
  iterations: 5,
};

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got «${raw}»`);
  }
  return value;
}

export function perfVolumes(): PerfVolumes {
  return {
    stores: positiveInt('PERF_STORES', DEFAULTS.stores),
    skus: positiveInt('PERF_SKUS', DEFAULTS.skus),
    categories: positiveInt('PERF_CATEGORIES', DEFAULTS.categories),
    basketSize: positiveInt('PERF_BASKET_SIZE', DEFAULTS.basketSize),
    operators: positiveInt('PERF_OPERATORS', DEFAULTS.operators),
    pastWaves: positiveInt('PERF_PAST_WAVES', DEFAULTS.pastWaves),
    photosPerTask: positiveInt('PERF_PHOTOS_PER_TASK', DEFAULTS.photosPerTask),
    iterations: positiveInt('PERF_ITERATIONS', DEFAULTS.iterations),
  };
}
