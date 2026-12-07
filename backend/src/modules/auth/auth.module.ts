import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { RegionsModule } from '../regions/regions.module';
import { SessionsModule } from '../sessions/sessions.module';
import { AuthUsersRepository } from './auth-users.repository';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginAttemptsRepository } from './lockout/login-attempts.repository';
import { LoginLockoutService } from './lockout/login-lockout.service';
import { MeController } from './me.controller';
import { MeService } from './me.service';
import { ProfileRepository } from './profile.repository';
import { PasswordVerifier } from './password-verifier';
import { SuperadminContactService } from './superadmin-contact.service';

/** Вход и выход из админки, блокировка после неудачных попыток, `GET /admin/me` (BE-1.03, BE-1.04). */
@Module({
  imports: [AccessModule, RegionsModule, SessionsModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    AuthUsersRepository,
    LoginAttemptsRepository,
    LoginLockoutService,
    MeService,
    PasswordVerifier,
    ProfileRepository,
    SuperadminContactService,
  ],
  exports: [SuperadminContactService],
})
export class AuthModule {}
