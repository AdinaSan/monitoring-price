import { Module } from '@nestjs/common';
import { WaveWeeksRepository } from './wave-weeks.repository';
import { WaveWeeksService } from './wave-weeks.service';

/** Выбор волны по ISO-неделе старта (Q-07) для дашборда и профиля оператора. */
@Module({
  providers: [WaveWeeksRepository, WaveWeeksService],
  exports: [WaveWeeksService, WaveWeeksRepository],
})
export class WaveWeeksModule {}
