import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { AccessService } from '../access/access.service';
import { permissionListOf } from '../access/permission-matrix';
import { isOfficeRole } from '../access/permission.enum';
import type { RegionScope } from '../access/region-scope';
import { AuditAction, AuditEntity } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import { RegionsService } from '../regions/regions.service';
import { AuthUsersRepository } from './auth-users.repository';
import { AuthMethod } from './auth-method.enum';
import type { Me } from './dto/me.dto';
import type { UpdateMeRequest } from './dto/update-me.dto';
import { ProfileRepository } from './profile.repository';

/** Собирает `Me` и применяет изменения профиля (`PATCH /admin/me`). */
@Injectable()
export class MeService {
  constructor(
    private readonly users: AuthUsersRepository,
    private readonly profile: ProfileRepository,
    private readonly access: AccessService,
    private readonly regions: RegionsService,
    private readonly audit: AuditService,
  ) {}

  /** `scope` — уже известная зона видимости (из principal), иначе загружается. */
  async getMe(userId: string, scope?: RegionScope): Promise<Me> {
    const user = await this.users.findProfile(userId);
    if (!user || !isOfficeRole(user.role)) {
      throw new DomainException(ErrorCode.UNAUTHORIZED);
    }
    const regionScope =
      scope ?? (await this.access.regionScopeFor(user.id, user.role));
    return {
      id: user.id,
      login: user.login ?? '',
      full_name: user.fullName,
      // У офисных сотрудников почта обязательна при создании; пусто только у старых записей.
      email: user.email ?? '',
      role: user.role,
      language: user.locale,
      all_regions: regionScope.allRegions,
      regions: await this.regions.listVisible(regionScope),
      permissions: permissionListOf(user.role),
      created_at: user.createdAt.toISOString(),
      auth_method: AuthMethod.Password,
    };
  }

  /** Язык профиля; запись в аудит в одной транзакции. Без изменений ничего не пишется. */
  async update(
    request: UpdateMeRequest,
    scope: RegionScope,
    actor: ActorContext,
  ): Promise<Me> {
    const userId = actor.actorId;
    const before = await this.getMe(userId, scope);
    const diff: Record<string, unknown> = {};
    if (
      request.language !== undefined &&
      request.language !== before.language
    ) {
      diff.language = { old: before.language, new: request.language };
    }
    if (Object.keys(diff).length === 0) {
      return before;
    }
    await this.profile.transaction(async (tx) => {
      if (diff.language !== undefined && request.language !== undefined) {
        await this.profile.updateLocale(userId, request.language, tx);
      }
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Users,
          entityId: userId,
          action: AuditAction.Update,
          diff: { ...diff, self_service: true },
        },
        tx,
      );
    });
    return this.getMe(userId, scope);
  }
}
