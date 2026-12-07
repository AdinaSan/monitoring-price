import { Module } from '@nestjs/common';
import { RegionsModule } from '../regions/regions.module';
import { SessionsModule } from '../sessions/sessions.module';
import { PasswordPolicyService } from './password-policy.service';
import { UserRegionsResolver } from './user-regions.resolver';
import { UserUpdateService } from './user-update.service';
import { UserSessionsController } from './user-sessions.controller';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

/** Сотрудники офиса (BE-1.08): CRUD, роль и регионы, отключение, сброс пароля. */
@Module({
  imports: [RegionsModule, SessionsModule],
  controllers: [UsersController, UserSessionsController],
  providers: [
    UsersRepository,
    UsersService,
    UserUpdateService,
    UserRegionsResolver,
    PasswordPolicyService,
  ],
})
export class UsersModule {}
