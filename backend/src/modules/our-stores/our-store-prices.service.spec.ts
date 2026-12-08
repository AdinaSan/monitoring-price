import { Test } from '@nestjs/testing';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { UserRole } from '../../common/enums';
import type { DbExecutor } from '../../database/database.types';
import type { AdminPrincipal } from '../access/admin-principal';
import { RegionScope } from '../access/region-scope';
import { AuditAction } from '../audit/audit.enums';
import { type AuditRecord, AuditService } from '../audit/audit.service';
import { OurStorePricesRepository } from './our-store-prices.repository';
import { OurStorePriceGapsRepository } from './our-store-price-gaps.repository';
import { OurStorePricesService } from './our-store-prices.service';
import { OurStoresService } from './our-stores.service';

const TX: DbExecutor | null = null;
const ACTOR = {
  actorId: 'super-1',
  ip: null,
  userAgent: null,
  requestId: null,
};
const ADMIN: AdminPrincipal = {
  userId: 'super-1',
  sessionId: 's',
  role: UserRole.Super,
  permissions: new Set(),
  regionScope: RegionScope.all(),
};
const STORE = 'our-1';
const ITEM_A = 'item-a';
const ITEM_B = 'item-b';

async function setup(archivedAt: Date | null = null) {
  const repository = {
    existingItemIds: jest.fn((ids: readonly string[]) =>
      Promise.resolve(new Set(ids.filter((id) => id !== 'ghost'))),
    ),
    stored: jest.fn(() =>
      Promise.resolve([
        { id: 'p-a', basketItemId: ITEM_A, price: 1000, regularPrice: null },
      ]),
    ),
    upsert: jest.fn(() => Promise.resolve('p-new')),
    findByItems: jest.fn(() => Promise.resolve([])),
    transaction: <T>(work: (tx: DbExecutor | null) => Promise<T>) => work(TX),
  };
  const recorded: AuditRecord[] = [];
  const audit = {
    record: (entry: AuditRecord) => {
      recorded.push(entry);
      return Promise.resolve();
    },
  };
  const ourStores = {
    getRow: jest.fn(() => Promise.resolve({ id: STORE, archivedAt })),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      OurStorePricesService,
      { provide: OurStorePricesRepository, useValue: repository },
      { provide: OurStorePriceGapsRepository, useValue: {} },
      { provide: OurStoresService, useValue: ourStores },
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  return {
    service: moduleRef.get(OurStorePricesService),
    repository,
    recorded,
  };
}

describe('OurStorePricesService.upsert', () => {
  it('skips unchanged prices and audits only real changes', async () => {
    const { service, repository, recorded } = await setup();
    await service.upsert(
      STORE,
      {
        items: [
          { basket_item_id: ITEM_A, price: 1000 },
          { basket_item_id: ITEM_B, price: 2000, regular_price: 2500 },
        ],
      },
      ADMIN,
      ACTOR,
    );
    expect(repository.upsert).toHaveBeenCalledTimes(1);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.action).toBe(AuditAction.Create);
    expect(recorded[0]?.diff).toMatchObject({
      basket_item_id: ITEM_B,
      price: { old: null, new: 2000 },
    });
  });

  it('rejects unknown basket items without saving anything', async () => {
    const { service, repository } = await setup();
    await expect(
      service.upsert(
        STORE,
        { items: [{ basket_item_id: 'ghost', price: 10 }] },
        ADMIN,
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
      details: { basket_item_ids: ['ghost'] },
    });
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('refuses prices for an archived store', async () => {
    const { service } = await setup(new Date());
    await expect(
      service.upsert(
        STORE,
        { items: [{ basket_item_id: ITEM_A, price: 10 }] },
        ADMIN,
        ACTOR,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LOCATION_ARCHIVED });
  });
});
