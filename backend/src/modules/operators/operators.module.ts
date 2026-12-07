import { Module } from '@nestjs/common';
import { AccessJournalModule } from '../access-journal/access-journal.module';
import { AppAuthModule } from '../app-auth/app-auth.module';
import { InvitationsModule } from '../invitations/invitations.module';
import { RegionsModule } from '../regions/regions.module';
import { OperatorAccessController } from './operator-access.controller';
import { OperatorAccessService } from './operator-access.service';
import { OperatorChanges } from './operator-changes';
import { OperatorUnlinkService } from './operator-unlink.service';
import { OperatorTaskLocksRepository } from './operator-task-locks.repository';
import { OperatorsController } from './operators.controller';
import { OperatorsRepository } from './operators.repository';
import { OperatorsService } from './operators.service';

/** Операторы в админке (BE-1.11, BE-1.13, BE-1.14): приглашения, отвязка, восстановление, журнал доступа. */
@Module({
  imports: [
    AccessJournalModule,
    AppAuthModule,
    InvitationsModule,
    RegionsModule,
  ],
  controllers: [OperatorsController, OperatorAccessController],
  providers: [
    OperatorsRepository,
    OperatorsService,
    OperatorAccessService,
    OperatorUnlinkService,
    OperatorChanges,
    OperatorTaskLocksRepository,
  ],
})
export class OperatorsModule {}
