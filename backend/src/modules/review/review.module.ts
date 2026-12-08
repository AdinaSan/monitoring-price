import { Module } from '@nestjs/common';
import { BulkAcceptService } from './bulk-accept.service';
import { AppRowsModule } from '../app-rows/app-rows.module';
import { PiModule } from '../pi/pi.module';
import { RowHistoryModule } from '../row-history/row-history.module';
import { MarketReviewService } from './market-review.service';
import { ReviewQueriesRepository } from './review-queries.repository';
import { ReviewQueriesService } from './review-queries.service';
import { ReviewRowsController } from './review-rows.controller';
import { ReviewStoresController } from './review-stores.controller';
import { ReviewWritesRepository } from './review-writes.repository';
import { RowReviewService } from './row-review.service';

/** Проверка и утверждение офисом (BE-5.01…5.06). */
@Module({
  imports: [AppRowsModule, RowHistoryModule, PiModule],
  controllers: [ReviewStoresController, ReviewRowsController],
  providers: [
    ReviewQueriesRepository,
    ReviewWritesRepository,
    ReviewQueriesService,
    RowReviewService,
    MarketReviewService,
    BulkAcceptService,
  ],
})
export class ReviewModule {}
