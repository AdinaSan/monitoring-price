import { Module } from '@nestjs/common';
import { RowHistoryController } from './row-history.controller';
import { RowHistoryRepository } from './row-history.repository';
import { RowHistoryService } from './row-history.service';

/** История строк задания (`row_events`, BE-3.08): запись в транзакции изменения и чтение для админки. */
@Module({
  controllers: [RowHistoryController],
  providers: [RowHistoryRepository, RowHistoryService],
  exports: [RowHistoryService],
})
export class RowHistoryModule {}
