import { Injectable } from '@nestjs/common';
import type { AdminPrincipal } from './admin-principal';
import type { RolesMatrixResponse } from './dto/roles-matrix.dto';
import {
  permissionListOf,
  permissionsOf,
  regionScopeKindOf,
} from './permission-matrix';
import {
  OFFICE_ROLES,
  type OfficeRole,
  Permission,
  RegionScopeKind,
} from './permission.enum';
import { RegionScope } from './region-scope';
import { UserRegionsRepository } from './user-regions.repository';

export interface PrincipalSource {
  userId: string;
  sessionId: string;
  role: OfficeRole;
}

/** Собирает principal: права из матрицы и зону видимости по регионам. */
@Injectable()
export class AccessService {
  constructor(private readonly userRegions: UserRegionsRepository) {}

  async principalFor(source: PrincipalSource): Promise<AdminPrincipal> {
    return {
      ...source,
      permissions: permissionsOf(source.role),
      regionScope: await this.regionScopeFor(source.userId, source.role),
    };
  }

  /** Матрица прав для экрана «Роли». */
  rolesMatrix(): RolesMatrixResponse {
    return {
      permissions: Object.values(Permission),
      roles: OFFICE_ROLES.map((role) => ({
        role,
        region_scope: regionScopeKindOf(role),
        permissions: permissionListOf(role),
      })),
    };
  }

  async regionScopeFor(userId: string, role: OfficeRole): Promise<RegionScope> {
    if (regionScopeKindOf(role) === RegionScopeKind.All) {
      return RegionScope.all();
    }
    return RegionScope.assigned(await this.userRegions.findRegionIds(userId));
  }
}
