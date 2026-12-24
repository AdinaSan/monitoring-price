import { Module } from '@nestjs/common';
import { ImportsModule } from '../imports/imports.module';
import { CompositionActionsService } from './composition-actions.service';
import { CompositionController } from './composition.controller';
import { CompositionRepository } from './composition.repository';
import { CompositionService } from './composition.service';
import { CompositionWriter } from './composition.writer';
import { SkuCodesFileService } from './sku-codes-file.service';

/**
 * Состав корзины из справочника (Q-61): набор SKU или свой список, цены и продажи — из общего
 * файла. Корзины задают источник при создании, сборы пересобирают версию перед стартом.
 */
@Module({
  imports: [ImportsModule],
  controllers: [CompositionController],
  providers: [
    CompositionRepository,
    CompositionWriter,
    CompositionService,
    CompositionActionsService,
    SkuCodesFileService,
  ],
  exports: [CompositionService, CompositionActionsService],
})
export class BasketCompositionModule {}
