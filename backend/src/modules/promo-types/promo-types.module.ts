import { Module } from '@nestjs/common';
import { PromoTypesController } from './promo-types.controller';
import { PromoTypesRepository } from './promo-types.repository';
import { PromoTypesService } from './promo-types.service';

/** Типы промо (BE-2.11). */
@Module({
  controllers: [PromoTypesController],
  providers: [PromoTypesRepository, PromoTypesService],
  exports: [PromoTypesService],
})
export class PromoTypesModule {}
