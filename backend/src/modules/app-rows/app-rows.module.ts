import { Module } from '@nestjs/common';
import { IdempotencyModule } from '../../common/idempotency/idempotency.module';
import { PhotosModule } from '../photos/photos.module';
import { RowHistoryModule } from '../row-history/row-history.module';
import { AppPromoTypesController } from './app-promo-types.controller';
import { AppRowsController } from './app-rows.controller';
import { AppSyncController } from './app-sync.controller';
import { AppTaskRowsController } from './app-task-rows.controller';
import { RowPhotosView } from './presenters/row-photos';
import { AppPromoTypesRepository } from './queries/app-promo-types.repository';
import { OfficeFeedbackRepository } from './queries/office-feedback.repository';
import { OurPricesRepository } from './queries/our-prices.repository';
import { PreviousPricesRepository } from './queries/previous-prices.repository';
import { TaskHeaderRepository } from './queries/task-header.repository';
import { TaskRowsQueryRepository } from './queries/task-rows-query.repository';
import { CollectionSettingsService } from './services/collection-settings.service';
import { OfflineSyncService } from './services/offline-sync.service';
import { RowEntryWriter } from './services/row-entry-writer';
import { RowUpdateService } from './services/row-update.service';
import { RowsActualService } from './services/rows-actual.service';
import { TaskRowsService } from './services/task-rows.service';
import { RowWriteRepository } from './writes/row-write.repository';
import { TaskLockRepository } from './writes/task-lock.repository';

/**
 * Сбор цен оператором в Mini App: строки задания, сохранение строки, «Актуально», предупреждения,
 * блокировка при записи (S3: BE-3.04…3.09); аналог, базар, промо, фото строки, офлайн-синхронизация
 * (S4: BE-4.01…4.06).
 */
@Module({
  imports: [IdempotencyModule, RowHistoryModule, PhotosModule],
  controllers: [
    AppTaskRowsController,
    AppRowsController,
    AppSyncController,
    AppPromoTypesController,
  ],
  providers: [
    RowPhotosView,
    AppPromoTypesRepository,
    CollectionSettingsService,
    PreviousPricesRepository,
    OfficeFeedbackRepository,
    OurPricesRepository,
    TaskHeaderRepository,
    TaskRowsQueryRepository,
    RowWriteRepository,
    TaskLockRepository,
    RowEntryWriter,
    TaskRowsService,
    RowUpdateService,
    RowsActualService,
    OfflineSyncService,
  ],
  exports: [
    PreviousPricesRepository,
    OurPricesRepository,
    RowPhotosView,
    TaskHeaderRepository,
    TaskLockRepository,
    CollectionSettingsService,
  ],
})
export class AppRowsModule {}
