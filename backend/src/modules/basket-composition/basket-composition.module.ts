import { Module } from '@nestjs/common';
import { CompositionActionsService } from './composition-actions.service';
import { CompositionController } from './composition.controller';
import { CompositionRepository } from './composition.repository';
import { CompositionService } from './composition.service';
import { CompositionWriter } from './composition.writer';

/**
 * Состав корзины из справочника (Q-61): набор SKU или свой список, цены и продажи — из общего
 * файла. Корзины задают источник при создании, сборы пересобирают версию перед стартом.
 */
@Module({
  controllers: [CompositionController],
  providers: [
    CompositionRepository,
    CompositionWriter,
    CompositionService,
    CompositionActionsService,
  ],
  exports: [CompositionService, CompositionActionsService],
})
export class BasketCompositionModule {}
