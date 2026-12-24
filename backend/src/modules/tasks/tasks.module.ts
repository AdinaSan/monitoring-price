import { Module } from '@nestjs/common';
import { BasketOperatorsDistributor } from './basket-operators/basket-operators.distributor';
import { ReserveTaskGenerator } from './reserve-task.generator';
import { ReserveTasksRepository } from './reserve-tasks.repository';
import { TaskGenerator } from './task-generator';

/**
 * Задания волны — сторона генерации (BE-2.08): создание заданий и строк внутри транзакции
 * генератора волны; задания резервных маркетов «только недостающие» — после сбора основного
 * (BE-2.18). API оператора для заданий (взять, освободить, завершить) — модуль app-tasks.
 */
@Module({
  providers: [
    BasketOperatorsDistributor,
    TaskGenerator,
    ReserveTasksRepository,
    ReserveTaskGenerator,
  ],
  exports: [TaskGenerator, BasketOperatorsDistributor],
})
export class TasksModule {}
