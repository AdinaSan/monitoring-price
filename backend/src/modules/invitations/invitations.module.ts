import { Module } from '@nestjs/common';
import { InvitationsRepository } from './invitations.repository';
import { InvitationsService } from './invitations.service';

/** Ссылки-приглашения операторов (BE-1.11): выпуск, погашение, поиск по токену. */
@Module({
  providers: [InvitationsRepository, InvitationsService],
  exports: [InvitationsRepository, InvitationsService],
})
export class InvitationsModule {}
