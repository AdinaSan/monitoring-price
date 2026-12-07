import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  toPaginationMeta,
  toPaginationOffset,
} from '../../../common/dto/pagination.dto';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import type { ActorContext } from '../../../common/http/actor-context';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import type { AdminPrincipal } from '../../access/admin-principal';
import { diffFields } from '../../audit/audit-diff';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { AuditService } from '../../audit/audit.service';
import { assertCanSeeArchived, canSeeArchived } from '../shared/archive-access';
import {
  archivedError,
  inUseError,
  LocationEntity,
  mapUniqueViolation,
  notFound,
  type UniqueRule,
} from '../shared/location-errors';
import { isoOrNull } from '../shared/location-schemas';
import type {
  City,
  CreateCityRequest,
  ListCitiesQuery,
  UpdateCityRequest,
} from './dto/city.dto';
import { type CityRow, CitiesRepository } from './cities.repository';

const AUDITED_FIELDS = ['name_ru', 'name_uz', 'name_en'] as const;
const NAME_TAKEN: UniqueRule = {
  constraint: 'cities_region_name_active_uq',
  code: ErrorCode.LOCATION_NAME_TAKEN,
  details: { entity: LocationEntity.City, field: 'name_ru' },
};

export function toCity(row: CityRow): City {
  return {
    id: row.id,
    region_id: row.regionId,
    region_name_ru: row.regionNameRu,
    name_ru: row.nameRu,
    name_uz: row.nameUz,
    name_en: row.nameEn,
    archived_at: isoOrNull(row.archivedAt),
    stores_count: row.storesCount,
    our_stores_count: row.ourStoresCount,
  };
}

const auditState = (city: City) => ({
  name_ru: city.name_ru,
  name_uz: city.name_uz,
  name_en: city.name_en,
});

/**
 * Города региона (BE-2.01). Чтение — в зоне видимости; изменение — суперадмин.
 * Архивация запрещена, пока в городе есть действующие маркеты или наши магазины.
 */
@Injectable()
export class CitiesService {
  constructor(
    private readonly repository: CitiesRepository,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async list(
    query: ListCitiesQuery,
    admin: AdminPrincipal,
  ): Promise<Paginated<City>> {
    assertCanSeeArchived(query.status, admin);
    if (query.region_id !== undefined) {
      admin.regionScope.assertRegion(query.region_id);
    }
    const { rows, total } = await this.repository.list({
      scope: admin.regionScope,
      regionId: query.region_id,
      search: query.q,
      status: query.status,
      limit: query.page_size,
      offset: toPaginationOffset(query),
    });
    return { items: rows.map(toCity), meta: toPaginationMeta(query, total) };
  }

  async get(id: string, admin: AdminPrincipal): Promise<City> {
    const row = await this.repository.find(id);
    if (!row || (row.archivedAt !== null && !canSeeArchived(admin))) {
      throw notFound();
    }
    admin.regionScope.assertRegion(row.regionId);
    return toCity(row);
  }

  async create(
    request: CreateCityRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<City> {
    admin.regionScope.assertRegion(request.region_id);
    const region = await this.repository.findRegion(request.region_id);
    if (!region) {
      throw notFound();
    }
    if (region.archivedAt !== null) {
      throw archivedError(LocationEntity.Region, region.id);
    }
    const id = await this.write(async (tx) => {
      const created = await this.repository.insert(
        {
          regionId: request.region_id,
          nameRu: request.name_ru,
          nameUz: request.name_uz ?? null,
          nameEn: request.name_en ?? null,
          updatedBy: actor.actorId,
        },
        tx,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Cities,
          entityId: created,
          action: AuditAction.Create,
          diff: { ...request },
        },
        tx,
      );
      return created;
    });
    return this.require(id);
  }

  async update(
    id: string,
    request: UpdateCityRequest,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<City> {
    const before = await this.get(id, admin);
    await this.write(async (tx) => {
      await this.repository.update(
        id,
        {
          nameRu: request.name_ru,
          nameUz: request.name_uz,
          nameEn: request.name_en,
          updatedBy: actor.actorId,
        },
        tx,
      );
      const diff = diffFields(
        auditState(before),
        auditState({ ...before, ...request }),
        AUDITED_FIELDS,
      );
      await this.audit.record(
        {
          actor,
          entity: AuditEntity.Cities,
          entityId: id,
          action: AuditAction.Update,
          diff,
        },
        tx,
      );
    });
    return this.require(id);
  }

  async archive(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<City> {
    const city = await this.get(id, admin);
    if (city.archived_at !== null) {
      return city;
    }
    if (city.stores_count > 0 || city.our_stores_count > 0) {
      throw inUseError(LocationEntity.City, {
        active_stores: city.stores_count,
        active_our_stores: city.our_stores_count,
      });
    }
    await this.setArchived(id, this.clock.now(), actor, AuditAction.Archive);
    return this.require(id);
  }

  async restore(
    id: string,
    admin: AdminPrincipal,
    actor: ActorContext,
  ): Promise<City> {
    const city = await this.get(id, admin);
    if (city.archived_at === null) {
      return city;
    }
    const region = await this.repository.findRegion(city.region_id);
    if (!region || region.archivedAt !== null) {
      throw archivedError(LocationEntity.Region, city.region_id);
    }
    await this.setArchived(id, null, actor, AuditAction.Restore);
    return this.require(id);
  }

  private setArchived(
    id: string,
    archivedAt: Date | null,
    actor: ActorContext,
    action: AuditAction,
  ): Promise<void> {
    return this.write(async (tx) => {
      await this.repository.setArchived(id, archivedAt, actor.actorId, tx);
      await this.audit.record(
        { actor, entity: AuditEntity.Cities, entityId: id, action },
        tx,
      );
    });
  }

  private async require(id: string): Promise<City> {
    const row = await this.repository.find(id);
    if (!row) {
      throw notFound();
    }
    return toCity(row);
  }

  private async write<T>(work: (tx: DbExecutor) => Promise<T>): Promise<T> {
    try {
      return await this.repository.transaction(work);
    } catch (error: unknown) {
      throw mapUniqueViolation(error, [NAME_TAKEN]);
    }
  }
}
