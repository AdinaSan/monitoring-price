import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { AdminSessionGuard } from './guards/admin-session.guard';
import { OriginGuard } from './guards/origin.guard';
import { MySessionsController } from './my-sessions.controller';
import { SessionCookie } from './session-cookie';
import { SessionsRepository } from './sessions.repository';
import { SessionsService } from './sessions.service';
import { UserSessionsService } from './user-sessions.service';

/**
 * Сессии админки: выдача и проверка, cookie, guard сессии и CSRF, «Мои сеансы».
 * Guard'ы экспортируются и подключаются глобально в AppModule (порядок важен).
 */
@Module({
  imports: [AccessModule],
  controllers: [MySessionsController],
  providers: [
    SessionsRepository,
    SessionsService,
    UserSessionsService,
    SessionCookie,
    AdminSessionGuard,
    OriginGuard,
  ],
  exports: [
    SessionsService,
    UserSessionsService,
    SessionCookie,
    AdminSessionGuard,
    OriginGuard,
  ],
})
export class SessionsModule {}
