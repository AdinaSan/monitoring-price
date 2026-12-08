import { Injectable } from '@nestjs/common';
import { UserStatus } from '../../common/enums';
import type { ActorContext } from '../../common/http/actor-context';
import type { DbExecutor } from '../../database/database.types';
import { diffFields } from '../audit/audit-diff';
import { AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { SessionsService } from '../sessions/sessions.service';
import type { OfficeUser } from './dto/user.dto';
import type { UpdateUserRequest } from './dto/user-requests.dto';
import { UserRegionsResolver } from './user-regions.resolver';
import {
  AUDITED_USER_FIELDS,
  assertNotLastSuperadmin,
  auditActionForUpdate,
  normalizeAllRegions,
  removesActiveSuperadmin,
  type UserState,
} from './user-rules';
import { toUserState } from './users.mapper';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

/**
 * Изменение сотрудника: ФИО, почта, роль, регионы, язык, статус (BE-1.08).
 * - отключение — мягкое: статус `disabled`, все сеансы завершаются, данные остаются;
 * - последнего активного суперадмина нельзя понизить или отключить (409 `LAST_SUPERADMIN`),
 *   проверка под блокировкой строк суперадминов — параллельные изменения не обходят правило;
 * - роль и регионы действуют сразу: guard читает их из БД на каждый запрос.
 */
@Injectable()
export class UserUpdateService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly users: UsersService,
    private readonly regionsResolver: UserRegionsResolver,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async update(
    id: string,
    request: UpdateUserRequest,
    actor: ActorContext,
  ): Promise<OfficeUser> {
    const current = await this.users.requireUser(id);
    const currentRegionIds =
      (await this.repository.regionIdsByUser([id])).get(id) ?? [];
    const before = toUserState(current, currentRegionIds);
    const role = request.role ?? before.role;
    const allRegions = normalizeAllRegions(
      role,
      request.all_regions ?? before.all_regions,
    );
    const after: UserState = {
      full_name: request.full_name ?? before.full_name,
      email: request.email ?? before.email,
      role,
      status: request.status ?? before.status,
      language: request.language ?? before.language,
      all_regions: allRegions,
      region_ids: await this.regionsResolver.resolve(
        role,
        request.region_ids ?? before.region_ids,
        allRegions,
      ),
    };
    if (request.email !== undefined && request.email !== before.email) {
      await this.users.assertUnique({ email: request.email }, id);
    }
    const diff = diffFields(before, after, AUDITED_USER_FIELDS);
    if (Object.keys(diff).length > 0) {
      await this.repository.transaction((tx) =>
        this.apply(id, before, after, actor, tx),
      );
    }
    return this.users.get(id);
  }

  private async apply(
    id: string,
    before: UserState,
    after: UserState,
    actor: ActorContext,
    tx: DbExecutor,
  ): Promise<void> {
    if (removesActiveSuperadmin(before, after)) {
      const others = await this.repository.lockOtherActiveSuperadmins(id, tx);
      assertNotLastSuperadmin(before, after, others);
    }
    const diff = diffFields(before, after, AUDITED_USER_FIELDS);
    await this.repository.update(
      id,
      {
        fullName: after.full_name,
        email: after.email,
        role: after.role,
        status: after.status,
        locale: after.language,
        allRegions: after.all_regions,
        updatedBy: actor.actorId,
      },
      tx,
    );
    if (diff.region_ids !== undefined) {
      await this.repository.replaceRegions(
        id,
        after.region_ids,
        actor.actorId,
        tx,
      );
    }
    const diffWithSessions: Record<string, unknown> = { ...diff };
    if (
      after.status === UserStatus.Disabled &&
      before.status !== UserStatus.Disabled
    ) {
      diffWithSessions.sessions_revoked = await this.sessions.revokeAllForUser(
        id,
        actor,
        tx,
      );
    }
    await this.audit.record(
      {
        actor,
        entity: AuditEntity.Users,
        entityId: id,
        action: auditActionForUpdate(diff),
        diff: diffWithSessions,
      },
      tx,
    );
  }
}
