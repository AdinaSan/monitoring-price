import { Module } from '@nestjs/common';
import { AccessEventsRepository } from './access-events.repository';
import { AccessJournalService } from './access-journal.service';

/** Журнал доступа операторов (BE-1.13): запись событий и чтение для карточки оператора. */
@Module({
  providers: [AccessEventsRepository, AccessJournalService],
  exports: [AccessJournalService],
})
export class AccessJournalModule {}
