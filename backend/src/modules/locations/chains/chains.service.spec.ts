import { Test } from '@nestjs/testing';
import { ChainKind } from '../../../common/enums';
import { FakeClock } from '../../../common/testing/fake-clock';
import { Clock } from '../../../common/time/clock';
import type { DbExecutor } from '../../../database/database.types';
import { AuditAction, AuditEntity } from '../../audit/audit.enums';
import { type AuditRecord, AuditService } from '../../audit/audit.service';
import { StoreRoleKeeper } from '../stores/store-role.keeper';
import { ChainCreator } from './chain-creator';
import { ChainsRepository } from './chains.repository';
import { ChainsService } from './chains.service';

const TX: DbExecutor | null = null;
const ACTOR = {
  actorId: 'super-1',
  ip: null,
  userAgent: null,
  requestId: null,
};

const chain = (archivedAt: Date | null) => ({
  id: 'chain-1',
  name: 'Makro',
  kind: ChainKind.Chain,
  pricesDiffer: false,
  archivedAt,
  storesCount: 2,
});

async function setup(archivedAt: Date | null) {
  const repository = {
    find: jest.fn(() => Promise.resolve(chain(archivedAt))),
    setArchived: jest.fn(() => Promise.resolve()),
    archiveStores: jest.fn(() => Promise.resolve(['store-1', 'store-2'])),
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
      ChainsService,
      { provide: ChainsRepository, useValue: repository },
      { provide: AuditService, useValue: audit },
      { provide: ChainCreator, useValue: {} },
      { provide: StoreRoleKeeper, useValue: {} },
      { provide: Clock, useValue: new FakeClock() },
    ],
  }).compile();
  return { service: moduleRef.get(ChainsService), repository, recorded };
}

describe('ChainsService.archive', () => {
  it('archives the chain with its stores and audits every row', async () => {
    const { service, repository, recorded } = await setup(null);
    await service.archive('chain-1', ACTOR);
    expect(repository.archiveStores).toHaveBeenCalledTimes(1);
    const entities = recorded.map((entry) => `${entry.entity}:${entry.action}`);
    expect(entities).toEqual([
      `${AuditEntity.Chains}:${AuditAction.Archive}`,
      `${AuditEntity.Stores}:${AuditAction.Archive}`,
      `${AuditEntity.Stores}:${AuditAction.Archive}`,
    ]);
  });

  it('is idempotent for an archived chain', async () => {
    const { service, repository, recorded } = await setup(new Date());
    await service.archive('chain-1', ACTOR);
    expect(repository.setArchived).not.toHaveBeenCalled();
    expect(recorded).toHaveLength(0);
  });
});
