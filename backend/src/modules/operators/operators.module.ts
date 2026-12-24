import { Module } from '@nestjs/common';
import { BotOutboxModule } from '../bot-outbox/bot-outbox.module';
import { AccessJournalModule } from '../access-journal/access-journal.module';
import { AppAuthModule } from '../app-auth/app-auth.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { LocksModule } from '../locks/locks.module';
import { RegionsModule } from '../regions/regions.module';
import { WaveWeeksModule } from '../wave-weeks/wave-weeks.module';
import { OperatorActivityRepository } from './operator-activity.repository';
import { OperatorActivityService } from './operator-activity.service';
import { OperatorProfileController } from './operator-profile.controller';
import { OperatorStatsRepository } from './operator-stats.repository';
import { OperatorStatsService } from './operator-stats.service';
import { OperatorAccessController } from './operator-access.controller';
import { OperatorAccessService } from './operator-access.service';
import { OperatorChanges } from './operator-changes';
import { OperatorCreateService } from './operator-create.service';
import { OperatorPhoneService } from './operator-phone.service';
import { OperatorRegionTasksRepository } from './operator-region-tasks.repository';
import { OperatorUpdateService } from './operator-update.service';
import { OperatorUnlinkService } from './operator-unlink.service';
import { OperatorTaskLocksRepository } from './operator-task-locks.repository';
import { OperatorWaveTasksRepository } from './operator-wave-tasks.repository';
import { OperatorsController } from './operators.controller';
import { OperatorsRepository } from './operators.repository';
import { OperatorsService } from './operators.service';

/**
 * Операторы в админке (BE-1.11, BE-1.13, BE-1.14, BE-5.13): приглашения, отвязка, восстановление,
 * журнал доступа, работа в волне, статистика и календарь визитов.
 */
@Module({
  imports: [
    AccessJournalModule,
    AppAuthModule,
    BotOutboxModule,
    InvitationsModule,
    LocksModule,
    RegionsModule,
    WaveWeeksModule,
  ],
  controllers: [
    OperatorsController,
    OperatorAccessController,
    OperatorProfileController,
  ],
  providers: [
    OperatorsRepository,
    OperatorsService,
    OperatorAccessService,
    OperatorUnlinkService,
    OperatorChanges,
    OperatorCreateService,
    OperatorPhoneService,
    OperatorWaveTasksRepository,
    OperatorRegionTasksRepository,
    OperatorUpdateService,
    OperatorTaskLocksRepository,
    OperatorActivityRepository,
    OperatorActivityService,
    OperatorStatsRepository,
    OperatorStatsService,
  ],
})
export class OperatorsModule {}
