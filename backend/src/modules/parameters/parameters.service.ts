import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/time/clock';
import {
  PARAMETER_DEFAULTS,
  PARAMETERS_CACHE_TTL_MS,
  type ParameterKey,
} from './parameter-definitions';
import { ParametersRepository } from './parameters.repository';

interface CacheEntry {
  values: ReadonlyMap<string, unknown>;
  loadedAt: number;
}

/**
 * Типизированное чтение параметров системы (`system_parameters`) с коротким кэшем в памяти.
 * Нет строки в таблице — значение по умолчанию из сида; тип не совпал — ошибка (это баг данных,
 * CHECK в БД такого не допускает). Сервисы берут пороги и сроки только отсюда, не из констант.
 */
@Injectable()
export class ParametersService {
  private cache: CacheEntry | null = null;
  private loading: Promise<CacheEntry> | null = null;

  constructor(
    private readonly repository: ParametersRepository,
    private readonly clock: Clock,
  ) {}

  async getInteger(key: ParameterKey): Promise<number> {
    const value = await this.resolve(key);
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new TypeError(`System parameter ${key} is not an integer`);
    }
    return value;
  }

  /** Целое или дробное число (тип `decimal`, например порог отношения цен). */
  async getNumber(key: ParameterKey): Promise<number> {
    const value = await this.resolve(key);
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new TypeError(`System parameter ${key} is not a number`);
    }
    return value;
  }

  async getString(key: ParameterKey): Promise<string> {
    const value = await this.resolve(key);
    if (typeof value !== 'string') {
      throw new TypeError(`System parameter ${key} is not a string`);
    }
    return value;
  }

  async getBoolean(key: ParameterKey): Promise<boolean> {
    const value = await this.resolve(key);
    if (typeof value !== 'boolean') {
      throw new TypeError(`System parameter ${key} is not a boolean`);
    }
    return value;
  }

  /** Сбросить кэш — вызывать после изменения параметров (BE-2.10). */
  invalidate(): void {
    this.cache = null;
  }

  private async resolve(key: ParameterKey): Promise<unknown> {
    const { values } = await this.load();
    if (values.has(key)) {
      return values.get(key);
    }
    const fallback = PARAMETER_DEFAULTS.get(key);
    if (fallback === undefined) {
      throw new Error(`System parameter ${key} has no value and no default`);
    }
    return fallback.value;
  }

  private load(): Promise<CacheEntry> {
    const now = this.clock.now().getTime();
    if (this.cache && now - this.cache.loadedAt < PARAMETERS_CACHE_TTL_MS) {
      return Promise.resolve(this.cache);
    }
    // Одна загрузка на всех одновременных читателей.
    this.loading ??= this.repository
      .findAll()
      .then((rows) => {
        this.cache = {
          values: new Map(rows.map((row) => [row.key, row.value])),
          loadedAt: now,
        };
        return this.cache;
      })
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }
}
