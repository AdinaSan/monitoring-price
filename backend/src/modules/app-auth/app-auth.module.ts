import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AppAuthController } from './app-auth.controller';
import { AppAuthService } from './app-auth.service';
import { AppMeController } from './app-me.controller';
import { AppOperatorsRepository } from './app-operators.repository';
import { AppSessionsRepository } from './app-sessions.repository';
import { AppSessionsService } from './app-sessions.service';
import { AppSessionGuard } from './guards/app-session.guard';
import { OperatorContactService } from './operator-contact.service';

/**
 * Вход оператора в Mini App (BE-1.10): проверка Telegram initData, Bearer-сессии, профиль и язык.
 * AppSessionGuard подключается глобально в AppModule; AppSessionsService нужен отвязке оператора.
 */
@Module({
  imports: [AuthModule],
  controllers: [AppAuthController, AppMeController],
  providers: [
    AppAuthService,
    AppOperatorsRepository,
    AppSessionsRepository,
    AppSessionsService,
    AppSessionGuard,
    OperatorContactService,
  ],
  exports: [AppSessionsService, AppSessionGuard],
})
export class AppAuthModule {}
