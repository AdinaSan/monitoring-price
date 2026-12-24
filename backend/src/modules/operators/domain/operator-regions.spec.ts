import { ErrorCode } from '../../../common/errors/error-code.enum';
import { RegionScope } from '../../access/region-scope';
import {
  type OperatorRegionsInput,
  regionsOfReturned,
  resolveOperatorRegions,
} from './operator-regions';

const ACTIVE = ['tashkent', 'samarkand', 'bukhara'];
const input = (patch: Partial<OperatorRegionsInput>): OperatorRegionsInput => ({
  requested: [],
  allRegions: false,
  current: [],
  active: ACTIVE,
  scope: RegionScope.all(),
  ...patch,
});
const codeOf = (patch: Partial<OperatorRegionsInput>) => {
  try {
    resolveOperatorRegions(input(patch));
  } catch (error: unknown) {
    return error instanceof Error && 'code' in error ? error.code : error;
  }
  return null;
};

describe('resolveOperatorRegions', () => {
  it('keeps several regions and gives every active one for «all regions»', () => {
    expect(
      resolveOperatorRegions(input({ requested: ['tashkent', 'bukhara'] })),
    ).toEqual(['tashkent', 'bukhara']);
    expect(resolveOperatorRegions(input({ allRegions: true }))).toEqual(ACTIVE);
  });

  it('422 for no regions, unknown or archived ones', () => {
    expect(codeOf({})).toBe(ErrorCode.VALIDATION_FAILED);
    expect(codeOf({ requested: ['archived'] })).toBe(
      ErrorCode.VALIDATION_FAILED,
    );
  });

  it('a manager adds and removes only own regions, foreign ones stay untouched', () => {
    const scope = RegionScope.assigned(['tashkent', 'samarkand']);
    expect(
      resolveOperatorRegions(
        input({
          scope,
          current: ['tashkent', 'bukhara'],
          requested: ['samarkand', 'bukhara'],
        }),
      ),
    ).toEqual(['samarkand', 'bukhara']);
    expect(codeOf({ scope, requested: ['bukhara'] })).toBe(ErrorCode.FORBIDDEN);
    expect(
      codeOf({
        scope,
        current: ['tashkent', 'bukhara'],
        requested: ['tashkent'],
      }),
    ).toBe(ErrorCode.FORBIDDEN);
    expect(codeOf({ scope, allRegions: true })).toBe(ErrorCode.FORBIDDEN);
  });

  it('drops an archived region silently', () => {
    expect(
      resolveOperatorRegions(
        input({
          scope: RegionScope.assigned(['tashkent']),
          current: ['tashkent', 'archived'],
          requested: ['tashkent'],
        }),
      ),
    ).toEqual(['tashkent']);
  });
});

describe('regionsOfReturned', () => {
  const tashkentOnly = RegionScope.assigned(['tashkent']);

  it('takes the form regions; foreign ones stay with the operator', () => {
    const base = {
      ...input({ requested: ['tashkent'] }),
      currentAllRegions: false,
    };
    expect(
      regionsOfReturned({ ...base, current: ['samarkand', 'archived'] }),
    ).toEqual({ allRegions: false, regionIds: ['tashkent'] });
    expect(
      regionsOfReturned({
        ...base,
        current: ['samarkand', 'archived'],
        scope: tashkentOnly,
      }),
    ).toEqual({ allRegions: false, regionIds: ['tashkent', 'samarkand'] });
  });

  it('«all regions» is dropped only by someone who sees all of them', () => {
    const base = {
      ...input({ requested: ['tashkent'], current: ACTIVE }),
      currentAllRegions: true,
    };
    expect(regionsOfReturned(base).allRegions).toBe(false);
    expect(regionsOfReturned({ ...base, scope: tashkentOnly })).toEqual({
      allRegions: true,
      regionIds: ACTIVE,
    });
  });
});
