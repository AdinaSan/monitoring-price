import { Injectable } from '@nestjs/common';
import {
  toPaginationMeta,
  toPaginationOffset,
} from '../../common/dto/pagination.dto';
import { UserRole, UserStatus } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { hashPassword } from '../../common/security/password-hasher';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { RegionsService } from '../regions/regions.service';
import { SessionsService } from '../sessions/sessions.service';
import type { OfficeUser, OfficeUserPage } from './dto/user.dto';
import type {
  CreateUserRequest,
  ListUsersQuery,
} from './dto/user-requests.dto';
import { PasswordPolicyService } from './password-policy.service';
import { UserRegionsResolver } from './user-regions.resolver';
import { normalizeAllRegions } from './user-rules';
import { toOfficeUser } from './users.mapper';
import { type UserRow, UsersRepository } from './users.repository';

/**
 * Сотрудники офиса (BE-1.08): список, карточка, создание, сброс пароля.
 * Изменение роли, регионов и статуса — UserUpdateService. Каждое изменение пишется в аудит
 * в той же транзакции. Операторы здесь не управляются (BE-1.11+).
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly regionsResolver: UserRegionsResolver,
    private readonly regions: RegionsService,
    private readonly passwordPolicy: PasswordPolicyService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(query: ListUsersQuery): Promise<OfficeUserPage> {
    const filter = {
      status: query.status,
      regionId: query.region_id,
      search: query.q,
    };
    const [{ rows, total }, byRole] = await Promise.all([
      this.repository.list({
        ...filter,
        role: query.role,
        limit: query.page_size,
        offset: toPaginationOffset(query),
      }),
      this.repository.countByRole(filter),
    ]);
    return {
      items: await this.present(rows),
      meta: {
        ...toPaginationMeta(query, total),
        role_counts: {
          manager: byRole.get(UserRole.Manager) ?? 0,
          approver: byRole.get(UserRole.Approver) ?? 0,
          super: byRole.get(UserRole.Super) ?? 0,
        },
      },
    };
  }

  async get(id: string): Promise<OfficeUser> {
    const [user] = await this.present([await this.requireUser(id)]);
    if (!user) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return user;
  }

  async create(
    request: CreateUserRequest,
    actor: ActorContext,
  ): Promise<OfficeUser> {
    await this.passwordPolicy.assertValid(request.password, request.login);
    const allRegions = normalizeAllRegions(request.role, request.all_regions);
    const regionIds = await this.regionsResolver.resolve(
      request.role,
      request.region_ids,
      allRegions,
    );
    await this.assertUnique({ login: request.login, email: request.email });
    const passwordHash = await hashPassword(request.password);
    const created = await this.repository.transaction(async (tx) => {
      const row = await this.repository.insert(
        {
          role: request.role,
          status: UserStatus.Active,
          fullName: request.full_name,
          login: request.login,
          email: request.email,
          locale: request.language,
          allRegions,
          passwordHash,
          passwordChangedAt: this.clock.now(),
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.repository.replaceRegions(
        row.id,
        regionIds,
        actor.actorId,
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Users,
          entityId: row.id,
          action: AuditAction.Create,
          diff: {
            login: request.login,
            full_name: request.full_name,
            email: request.email,
            role: request.role,
            language: request.language,
            all_regions: allRegions,
            region_ids: regionIds,
          },
        },
        tx,
      );
      return row;
    });
    return this.get(created.id);
  }

  /** Новый пароль от суперадмина: снимает блокировку входа и завершает все сеансы сотрудника. */
  async resetPassword(
    id: string,
    password: string,
    actor: ActorContext,
  ): Promise<void> {
    const user = await this.requireUser(id);
    await this.passwordPolicy.assertValid(password, user.login ?? '');
    const passwordHash = await hashPassword(password);
    await this.repository.transaction(async (tx) => {
      await this.repository.update(
        id,
        {
          passwordHash,
          passwordChangedAt: this.clock.now(),
          failedLoginCount: 0,
          loginLockedUntil: null,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const revoked = await this.sessions.revokeAllForUser(id, actor, tx);
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Users,
          entityId: id,
          action: AuditAction.PasswordReset,
          diff: { sessions_revoked: revoked },
        },
        tx,
      );
    });
  }

  async requireUser(id: string, executor?: DbExecutor): Promise<UserRow> {
    const user = await this.repository.findOfficeUser(id, executor);
    if (!user) {
      throw new DomainException(ErrorCode.NOT_FOUND);
    }
    return user;
  }

  /** 409 `USER_ALREADY_EXISTS` с `details.field`, если логин или почта заняты. */
  async assertUnique(
    values: { login?: string; email?: string },
    exceptUserId?: string,
  ) {
    const field = await this.repository.findTakenField(values, exceptUserId);
    if (field !== null) {
      throw new DomainException(ErrorCode.USER_ALREADY_EXISTS, { field });
    }
  }

  private async present(rows: readonly UserRow[]): Promise<OfficeUser[]> {
    const regionIdsByUser = await this.repository.regionIdsByUser(
      rows.map((row) => row.id),
    );
    const regionList = await this.regions.findExisting([
      ...new Set([...regionIdsByUser.values()].flat()),
    ]);
    const regionById = new Map(regionList.map((region) => [region.id, region]));
    const now = this.clock.now();
    return rows.map((row) =>
      toOfficeUser(
        row,
        (regionIdsByUser.get(row.id) ?? []).flatMap(
          (regionId) => regionById.get(regionId) ?? [],
        ),
        now,
      ),
    );
  }
}
