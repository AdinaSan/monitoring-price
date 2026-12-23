import { Module } from '@nestjs/common';
import { AssignmentNotifier } from './assignment-notifier';
import { AssignmentsController } from './assignments.controller';
import { AssignmentsRepository } from './assignments.repository';
import { StoreAssignmentsService } from './store-assignments.service';
import { TaskAssignmentsService } from './task-assignments.service';

/**
 * Назначение операторов на маркеты (BE-2.09, Q-06): постоянное закрепление (применяется
 * генератором к каждой новой волне) и разовое на задание волны. Свободный выбор маркета
 * оператором — параметр `free_store_choice_enabled`, сам выбор — API Mini App в S3.
 */
@Module({
  controllers: [AssignmentsController],
  providers: [
    AssignmentNotifier,
    AssignmentsRepository,
    StoreAssignmentsService,
    TaskAssignmentsService,
  ],
})
export class AssignmentsModule {}
