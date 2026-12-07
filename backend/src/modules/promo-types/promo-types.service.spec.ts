import { Test } from '@nestjs/testing';
import { PromoIndexRule } from '../../common/enums';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { FakeClock } from '../../common/testing/fake-clock';
import { Clock } from '../../common/time/clock';
import { AuditAction } from '../audit/audit.enums';
import { AuditService } from '../audit/audit.service';
import {
  type PromoTypeRow,
  PromoTypesRepository,
} from './promo-types.repository';
import { PromoTypesService } from './promo-types.service';

const NOW = new Date('2026-12-06T10:00:00Z');
const actor: ActorContext = {
  actorId: 'actor',
  ip: null,
  userAgent: null,
  requestId: null,
};

function row(code: string): PromoTypeRow {
  return {
    id: `id-${code}`,
    code,
    nameRu: code,
    nameUz: code,
    nameEn: code,
    indexRule: PromoIndexRule.Count,
    paidQty: null,
    freeQty: null,
    inputFields: [],
    isVisible: true,
    sortOrder: 0,
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    updatedBy: null,
  };
}

async function setup(found: PromoTypeRow, used: boolean) {
  const repository = {
    findById: jest.fn(() => Promise.resolve(found)),
    transaction: jest.fn((work: (tx: unknown) => Promise<unknown>) => work({})),
    isUsed: jest.fn(() => Promise.resolve(used)),
    setArchived: jest.fn(() => Promise.resolve()),
    remove: jest.fn(() => Promise.resolve()),
  };
  const record = jest.fn(() => Promise.resolve());
  const moduleRef = await Test.createTestingModule({
    providers: [
      PromoTypesService,
      { provide: PromoTypesRepository, useValue: repository },
      { provide: AuditService, useValue: { record } },
      { provide: Clock, useValue: new FakeClock(NOW) },
    ],
  }).compile();
  return { service: moduleRef.get(PromoTypesService), repository, record };
}

describe('PromoTypesService.remove', () => {
  it('archives a used type instead of deleting it', async () => {
    const { service, repository, record } = await setup(row('custom'), true);
    await expect(service.remove('id-custom', actor)).resolves.toBe('archived');
    expect(repository.remove).not.toHaveBeenCalled();
    expect(repository.setArchived).toHaveBeenCalledWith(
      'id-custom',
      NOW,
      'actor',
      {},
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ action: AuditAction.Archive }),
      {},
    );
  });

  it('deletes an unused type', async () => {
    const { service, repository } = await setup(row('custom'), false);
    await expect(service.remove('id-custom', actor)).resolves.toBe('deleted');
    expect(repository.remove).toHaveBeenCalledTimes(1);
  });

  it('protects built-in types', async () => {
    const { service } = await setup(row('card_price'), false);
    await expect(service.remove('id-card_price', actor)).rejects.toMatchObject({
      code: ErrorCode.CATALOG_ITEM_PROTECTED,
    });
    await expect(service.remove('id-card_price', actor)).rejects.toBeInstanceOf(
      DomainException,
    );
  });
});
