import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../../common/enums';
import { MS_PER_MINUTE } from '../../../common/time/clock';
import { ParametersService } from '../../parameters/parameters.service';
import type { PriceWarningThresholds } from '../domain/price-warnings';

export interface CollectionSettings {
  thresholds: PriceWarningThresholds;
  /** `lock_timeout_minutes` в мс: на столько продлевается блокировка при записи. */
  lockTimeoutMs: number;
}

/**
 * Параметры записи строк. Читаются ДО транзакции: кэш параметров при промахе ходит в БД,
 * а внутри транзакции все запросы должны идти через её соединение.
 */
@Injectable()
export class CollectionSettingsService {
  constructor(private readonly parameters: ParametersService) {}

  async load(): Promise<CollectionSettings> {
    const [deviationPercent, extraZeroRatio, lockTimeoutMinutes] =
      await Promise.all([
        this.parameters.getInteger(
          SystemParameterKey.PriceDeviationThresholdPercent,
        ),
        this.parameters.getNumber(SystemParameterKey.PriceRatioReviewThreshold),
        this.parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
      ]);
    return {
      thresholds: { deviationPercent, extraZeroRatio },
      lockTimeoutMs: lockTimeoutMinutes * MS_PER_MINUTE,
    };
  }

  freeChoiceEnabled(): Promise<boolean> {
    return this.parameters.getBoolean(
      SystemParameterKey.FreeStoreChoiceEnabled,
    );
  }
}
