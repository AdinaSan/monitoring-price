import { Test } from '@nestjs/testing';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock } from '../../common/time/clock';
import type { DbExecutor } from '../../database/database.types';
import type { AdminPrincipal } from '../access/admin-principal';
import { UserRole } from '../../common/enums';
import { type Permission } from '../access/permission.enum';
import { RegionScope } from '../access/region-scope';
import { AuditAction } from '../audit/audit.enums';
import { type AuditRecord, AuditService } from '../audit/audit.service';
import { RecordStatus } from '../locations/shared/record-status';
import { RegionsAdminRepository } from './regions-admin.repository';
import { RegionsAdminService } from './regions-admin.service';

const TX: DbExecutor | null = null;
const ACTOR = {
  actorId: 'super-1',
  ip: null,
  userAgent: null,
  requestId: null,
};

function row(archivedAt: Date | null = null) {
  return {
    id: 'region-1',
    code: 'UZ-TK',
    nameRu: 'г. Ташкент',
    nameUz: 'Toshkent sh.',
    nameEn: 'Tashkent city',
    sortOrder: 1,
    archivedAt,
    storesCount: 0,
    citiesCount: 0,
    ourStoresCount: 0,
  };
}

async function setup(blockers: { stores: number; ourStores: number }) {
  const repository = {
    findById: jest.fn(() => Promise.resolve(row())),
    activeDependents: jest.fn(() => Promise.resolve(blockers)),
    setArchived: jest.fn(() => Promise.resolve()),
    transaction: <T>(work: (tx: DbExecutor | null) => Promise<T>) => work(TX),
  };
  const recorded: AuditRecord[] = [];
  const audit = {
    record: (entry: AuditRecord) => {
      recorded.push(entry);
      return Promise.resolve();
    },
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      RegionsAdminService,
      { provide: RegionsAdminRepository, useValue: repository },
      { provide: AuditService, useValue: audit },
      { provide: Clock, useValue: new FakeClock() },
    ],
  }).compile();
  return { service: moduleRef.get(RegionsAdminService), repository, recorded };
}

const principal = (permissions: Permission[]): AdminPrincipal => ({
  userId: 'u',
  sessionId: 's',
  role: UserRole.Manager,
  permissions: new Set(permissions),
  regionScope: RegionScope.all(),
});

describe('RegionsAdminService', () => {
  it('refuses to archive a region with active stores', async () => {
    const { service, repository } = await setup({ stores: 2, ourStores: 0 });
    await expect(service.archive('region-1', ACTOR)).rejects.toMatchObject({
      code: ErrorCode.LOCATION_IN_USE,
      details: { entity: 'region', active_stores: 2, active_our_stores: 0 },
    });
    expect(repository.setArchived).not.toHaveBeenCalled();
  });

  it('refuses to archive a region with active our stores', async () => {
    const { service } = await setup({ stores: 0, ourStores: 1 });
    await expect(service.archive('region-1', ACTOR)).rejects.toMatchObject({
      code: ErrorCode.LOCATION_IN_USE,
    });
  });

  it('archives an empty region and audits it', async () => {
    const { service, repository, recorded } = await setup({
      stores: 0,
      ourStores: 0,
    });
    await service.archive('region-1', ACTOR);
    expect(repository.setArchived).toHaveBeenCalledTimes(1);
    expect(recorded[0]).toMatchObject({
      action: AuditAction.Archive,
      entityId: 'region-1',
    });
  });

  it('hides archived regions from users without settings.manage', async () => {
    const { service } = await setup({ stores: 0, ourStores: 0 });
    await expect(
      service.list({ status: RecordStatus.All }, principal([])),
    ).rejects.toMatchObject({ code: ErrorCode.FORBIDDEN });
  });
});
