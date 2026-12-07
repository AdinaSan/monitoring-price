import { Test } from '@nestjs/testing';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { StorePairValidator } from './store-pair.validator';
import { StoresRepository } from './stores.repository';

const OUR_STORE_ID = 'our-1';
const REGION = 'region-tashkent';

async function setup(
  ourStore: {
    id: string;
    regionId: string;
    archivedAt: Date | null;
  } | null,
) {
  const repository = {
    findOurStore: jest.fn(() => Promise.resolve(ourStore ?? undefined)),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      StorePairValidator,
      { provide: StoresRepository, useValue: repository },
    ],
  }).compile();
  return moduleRef.get(StorePairValidator);
}

describe('StorePairValidator', () => {
  it('accepts an active our store from the same region', async () => {
    const validator = await setup({
      id: OUR_STORE_ID,
      regionId: REGION,
      archivedAt: null,
    });
    await expect(
      validator.assertPairable(REGION, OUR_STORE_ID),
    ).resolves.toBeUndefined();
  });

  it('rejects an unknown our store with NOT_FOUND', async () => {
    const validator = await setup(null);
    await expect(
      validator.assertPairable(REGION, OUR_STORE_ID),
    ).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });

  it('rejects an archived our store', async () => {
    const validator = await setup({
      id: OUR_STORE_ID,
      regionId: REGION,
      archivedAt: new Date(),
    });
    await expect(
      validator.assertPairable(REGION, OUR_STORE_ID),
    ).rejects.toMatchObject({
      code: ErrorCode.LOCATION_ARCHIVED,
      details: { entity: 'our_store', id: OUR_STORE_ID },
    });
  });

  it('rejects a pair across regions with both region ids in details', async () => {
    const validator = await setup({
      id: OUR_STORE_ID,
      regionId: 'region-samarkand',
      archivedAt: null,
    });
    await expect(
      validator.assertPairable(REGION, OUR_STORE_ID),
    ).rejects.toMatchObject({
      code: ErrorCode.STORE_PAIR_REGION_MISMATCH,
      details: {
        store_region_id: REGION,
        our_store_region_id: 'region-samarkand',
      },
    });
  });
});
