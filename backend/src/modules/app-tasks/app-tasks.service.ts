import { Injectable } from '@nestjs/common';
import { SystemParameterKey } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { Clock } from '../../common/time/clock';
import { ParametersService } from '../parameters/parameters.service';
import { compareAppTasks, toAppTask } from './app-task.mapper';
import { AppTasksRepository } from './app-tasks.repository';
import type { AppTask, AppTaskList } from './dto/app-task.dto';

/** «Мои задания» Mini App (BE-3.01): назначенные и свободные маркеты с прогрессом и блокировкой. */
@Injectable()
export class AppTasksService {
  constructor(
    private readonly repository: AppTasksRepository,
    private readonly parameters: ParametersService,
    private readonly clock: Clock,
  ) {}

  async list(operatorId: string): Promise<AppTaskList> {
    const now = this.clock.now();
    const [freeChoice, lockMinutes, reminderMinutes] = await Promise.all([
      this.parameters.getBoolean(SystemParameterKey.FreeStoreChoiceEnabled),
      this.parameters.getInteger(SystemParameterKey.LockTimeoutMinutes),
      this.parameters.getInteger(SystemParameterKey.LockReminderMinutes),
    ]);
    const records = await this.repository.listForOperator(
      operatorId,
      now,
      freeChoice,
    );
    const progress = await this.repository.progress(
      records.map((record) => record.id),
    );
    const assigned: AppTask[] = [];
    const free: AppTask[] = [];
    for (const record of records) {
      const task = toAppTask(record, progress.get(record.id), operatorId);
      const mine =
        record.operatorId === operatorId ||
        record.lock?.lockedBy === operatorId;
      (mine ? assigned : free).push(task);
    }
    assigned.sort(compareAppTasks);
    free.sort(compareAppTasks);
    return {
      active_task_id: assigned.find((task) => task.lock?.is_mine)?.id ?? null,
      assigned,
      free,
      lock_duration_minutes: lockMinutes,
      lock_reminder_minutes: reminderMinutes,
    };
  }

  /** Одно задание глазами оператора (ответ `take`); 404 — нет такого. */
  async get(taskId: string, operatorId: string): Promise<AppTask> {
    const record = await this.repository.findById(taskId, this.clock.now());
    if (record === undefined) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    const progress = await this.repository.progress([taskId]);
    return toAppTask(record, progress.get(taskId), operatorId);
  }
}
