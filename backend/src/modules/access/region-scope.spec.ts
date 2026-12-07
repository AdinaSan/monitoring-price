import { PgDialect } from 'drizzle-orm/pg-core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { regions } from '../../database/schema';
import { FOREIGN_REGION_REASON, RegionScope } from './region-scope';

const TASHKENT = '0194a1b2-0000-7000-8000-000000000001';
const SAMARKAND = '0194a1b2-0000-7000-8000-000000000002';
const dialect = new PgDialect();

describe('RegionScope', () => {
  it('lets the superadmin see every region without a filter', () => {
    const scope = RegionScope.all();

    expect(scope.includes(SAMARKAND)).toBe(true);
    expect(scope.whereRegion(regions.id)).toBeUndefined();
    expect(() => {
      scope.assertRegion(SAMARKAND);
    }).not.toThrow();
  });

  it('limits a manager to assigned regions and rejects foreign ones with 403', () => {
    const scope = RegionScope.assigned([TASHKENT]);

    expect(scope.includes(TASHKENT)).toBe(true);
    expect(scope.includes(SAMARKAND)).toBe(false);
    try {
      scope.assertRegion(SAMARKAND);
      throw new Error('expected a DomainException');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(DomainException);
      expect(error).toMatchObject({
        code: ErrorCode.FORBIDDEN,
        details: { reason: FOREIGN_REGION_REASON, region_id: SAMARKAND },
      });
    }
  });

  it('builds an IN filter, or a false condition without regions', () => {
    const filter = RegionScope.assigned([TASHKENT]).whereRegion(regions.id);
    const empty = RegionScope.assigned([]).whereRegion(regions.id);

    expect(filter && dialect.sqlToQuery(filter).params).toEqual([TASHKENT]);
    expect(empty && dialect.sqlToQuery(empty).sql).toBe('false');
  });
});
