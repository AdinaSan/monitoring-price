import { ChainKind, ImportRowAction } from '../../../common/enums';
import { ImportIssueCode } from '../../imports/issues/import-issue-code.enum';
import type { CompetitorImportValues } from '../competitors-import.kind';
import { CompetitorDirectory } from './competitor-directory';
import { planCompetitorRows, summarizePlan } from './competitor-plan';

const city = (
  id: string,
  regionId: string,
  nameRu: string,
  nameUz: string,
) => ({
  id,
  regionId,
  regionName: `Регион ${regionId}`,
  nameRu,
  nameUz,
  nameEn: null,
});

const directory = new CompetitorDirectory({
  chains: [
    { id: 'makro', name: 'Makro', kind: ChainKind.Chain, archived: false },
    { id: 'old', name: 'Havas', kind: ChainKind.Chain, archived: true },
  ],
  cities: [
    city('tashkent', 'r1', 'Ташкент', 'Toşkent'),
    city('fergana', 'r2', 'Фергана', 'Farğona'),
    city('nurafshon-1', 'r1', 'Нурафшон', 'Nurafşon'),
    city('nurafshon-2', 'r2', 'Нурафшон', 'Nurafşon'),
  ],
  stores: [
    {
      chainId: 'makro',
      cityId: 'tashkent',
      name: 'Чиланзар',
      archived: false,
    },
    { chainId: 'makro', cityId: 'tashkent', name: 'Старый', archived: true },
  ],
  ourStores: [
    { id: 'our-1', code: 'K097', regionId: 'r1', regionName: 'Регион r1' },
  ],
});

const row = (patch: Partial<CompetitorImportValues>, rowNumber = 2) => ({
  rowNumber,
  values: {
    competitor: 'Makro',
    kind: ChainKind.Chain,
    city: 'Ташкент',
    store: 'Юнусабад',
    address: null,
    our_store_code: null,
    ...patch,
  },
});
const planOne = (patch: Partial<CompetitorImportValues>) => {
  const [planned] = planCompetitorRows([row(patch)], directory);
  return {
    action: planned?.action,
    codes: planned?.issues.map((issue) => issue.code),
  };
};

describe('planCompetitorRows', () => {
  it('reuses a competitor by name and finds the city by its Uzbek name, case-insensitively', () => {
    const [planned] = planCompetitorRows(
      [row({ competitor: 'MAKRO', city: 'TOŞKENT' })],
      directory,
    );
    expect(planned).toMatchObject({
      action: ImportRowAction.Create,
      issues: [],
      store: { chainId: 'makro', city: { id: 'tashkent' } },
    });
  });

  it('leaves an existing store untouched, warns about an archived one', () => {
    expect(planOne({ store: 'чиланзар', address: 'другой адрес' })).toEqual({
      action: ImportRowAction.Unchanged,
      codes: [],
    });
    expect(planOne({ store: 'Старый' })).toEqual({
      action: ImportRowAction.Unchanged,
      codes: [ImportIssueCode.StoreArchived],
    });
  });

  it.each([
    [{ city: 'Атлантида' }, ImportIssueCode.CityNotFound],
    [{ city: 'Нурафшон' }, ImportIssueCode.CityAmbiguous],
    [{ kind: ChainKind.Bazaar }, ImportIssueCode.CompetitorKindMismatch],
    [{ competitor: 'havas' }, ImportIssueCode.CompetitorArchived],
    [{ our_store_code: 'K999' }, ImportIssueCode.OurStoreNotFound],
    [
      { our_store_code: 'K097', city: 'Фергана' },
      ImportIssueCode.OurStoreOtherRegion,
    ],
  ])('reports %j as %s', (patch, code) => {
    expect(planOne(patch)).toEqual({
      action: ImportRowAction.Invalid,
      codes: [code],
    });
  });

  it('checks the file against itself: repeated stores and different kinds of a new competitor', () => {
    const planned = planCompetitorRows(
      [
        row({ competitor: 'Чорсу', kind: ChainKind.Bazaar }, 2),
        row({ competitor: 'чорсу', kind: ChainKind.Bazaar }, 3),
        row({ competitor: 'Чорсу', store: 'Второй' }, 4),
      ],
      directory,
    );
    expect(planned.map((item) => item.issues[0]?.code)).toEqual([
      undefined,
      ImportIssueCode.StoreDuplicateInFile,
      ImportIssueCode.CompetitorKindMismatch,
    ]);
    expect(planned[1]?.issues[0]?.params).toMatchObject({ first_row: 2 });
  });

  it('summarizes new competitors once and new stores by city', () => {
    const planned = planCompetitorRows(
      [
        row({ competitor: 'Baraka', store: 'A' }, 2),
        row({ competitor: 'baraka', store: 'B' }, 3),
        row({ competitor: 'Baraka', store: 'C', city: 'Фергана' }, 4),
        row({ store: 'Чиланзар' }, 5),
      ],
      directory,
    );
    expect(summarizePlan(planned)).toMatchObject({
      new_competitors: [{ name: 'Baraka', kind: ChainKind.Chain }],
      new_stores: 3,
      new_stores_by_city: [
        { city_id: 'tashkent', city_name_en: 'Ташкент', stores: 2 },
        { city_id: 'fergana', stores: 1 },
      ],
      unchanged_stores: 1,
    });
  });
});
