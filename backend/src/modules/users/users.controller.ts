import {
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import {
  ApiErrorResponse,
  ApiStandardErrors,
} from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type OfficeUser,
  type OfficeUserPage,
  OfficeUserPageSchema,
  OfficeUserSchema,
} from './dto/user.dto';
import {
  type CreateUserRequest,
  CreateUserRequestSchema,
  type ListUsersQuery,
  ListUsersQuerySchema,
  type ResetPasswordRequest,
  ResetPasswordRequestSchema,
  type UpdateUserRequest,
  UpdateUserRequestSchema,
  UserIdParamSchema,
} from './dto/user-requests.dto';
import {
  OFFICE_USER_EXAMPLE,
  OFFICE_USER_PAGE_EXAMPLE,
  PASSWORD_POLICY_EXAMPLE,
  USER_ALREADY_EXISTS_EXAMPLE,
} from './dto/users.examples';
import { UserUpdateService } from './user-update.service';
import { USERS_DOCS } from './users.docs';
import { UsersService } from './users.service';

const PasswordPolicyError = () =>
  ApiErrorResponse(ErrorCode.PASSWORD_POLICY_VIOLATION, {
    description:
      'Пароль не прошёл политику: `details.violations` — `too_short`, `too_long`, `same_as_login`.',
    details: PASSWORD_POLICY_EXAMPLE,
  });

@AdminController('users', ApiTag.AdminUsers)
@RequirePermissions(Permission.UsersManage)
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly updates: UserUpdateService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Сотрудники офиса', description: USERS_DOCS.list })
  @ApiOkResponse({
    description: 'Страница сотрудников.',
    standardSchema: OfficeUserPageSchema,
    example: OFFICE_USER_PAGE_EXAMPLE,
  })
  @ApiStandardErrors()
  list(
    @Query({ schema: ListUsersQuerySchema }) query: ListUsersQuery,
  ): Promise<OfficeUserPage> {
    return this.users.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка сотрудника', description: USERS_DOCS.get })
  @ApiOkResponse({
    description: 'Сотрудник.',
    standardSchema: OfficeUserSchema,
    example: OFFICE_USER_EXAMPLE,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  get(
    @Param('id', { schema: UserIdParamSchema }) id: string,
  ): Promise<OfficeUser> {
    return this.users.get(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Создать сотрудника',
    description: USERS_DOCS.create,
  })
  @ApiCreatedResponse({
    description: 'Сотрудник создан.',
    standardSchema: OfficeUserSchema,
    example: OFFICE_USER_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.USER_ALREADY_EXISTS, {
    description:
      'Логин или почта заняты: `details.field` — `login` или `email`.',
    details: USER_ALREADY_EXISTS_EXAMPLE,
  })
  @PasswordPolicyError()
  @ApiStandardErrors()
  create(
    @Body({ schema: CreateUserRequestSchema }) body: CreateUserRequest,
    @Actor() actor: ActorContext,
  ): Promise<OfficeUser> {
    return this.users.create(body, actor);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Изменить сотрудника',
    description: USERS_DOCS.update,
  })
  @ApiOkResponse({
    description: 'Сотрудник после изменения.',
    standardSchema: OfficeUserSchema,
    example: OFFICE_USER_EXAMPLE,
  })
  @ApiErrorResponse(ErrorCode.USER_ALREADY_EXISTS, {
    description: 'Почта занята другим сотрудником (`details.field = email`).',
    details: { field: 'email' },
  })
  @ApiErrorResponse(ErrorCode.LAST_SUPERADMIN, {
    description:
      'Изменение понизило бы или отключило последнего активного суперадмина.',
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  update(
    @Param('id', { schema: UserIdParamSchema }) id: string,
    @Body({ schema: UpdateUserRequestSchema }) body: UpdateUserRequest,
    @Actor() actor: ActorContext,
  ): Promise<OfficeUser> {
    return this.updates.update(id, body, actor);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Сбросить пароль сотрудника',
    description: USERS_DOCS.resetPassword,
  })
  @ApiNoContentResponse({
    description:
      'Пароль изменён, блокировка снята, сеансы сотрудника завершены.',
  })
  @PasswordPolicyError()
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async resetPassword(
    @Param('id', { schema: UserIdParamSchema }) id: string,
    @Body({ schema: ResetPasswordRequestSchema }) body: ResetPasswordRequest,
    @Actor() actor: ActorContext,
  ): Promise<void> {
    await this.users.resetPassword(id, body.password, actor);
  }
}
