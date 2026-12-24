import type { ChainKind } from '../../../common/enums';

/** Справочники, с которыми сверяется файл. */
export interface CompetitorDirectoryRows {
  readonly chains: readonly DirectoryChain[];
  /** Действующие города зоны видимости. */
  readonly cities: readonly DirectoryCity[];
  readonly stores: readonly DirectoryStore[];
  /** Действующие наши магазины. */
  readonly ourStores: readonly DirectoryOurStore[];
}

export interface DirectoryChain {
  readonly id: string;
  readonly name: string;
  readonly kind: ChainKind;
  readonly archived: boolean;
}
export interface DirectoryCity {
  readonly id: string;
  readonly regionId: string;
  readonly regionName: string;
  readonly nameRu: string;
  readonly nameUz: string | null;
  readonly nameEn: string | null;
}
export interface DirectoryStore {
  readonly chainId: string;
  readonly cityId: string;
  readonly name: string;
  readonly archived: boolean;
}
export interface DirectoryOurStore {
  readonly id: string;
  readonly code: string;
  readonly regionId: string;
  readonly regionName: string;
}

/** Название для сравнения: без учёта регистра, «ё», лишних пробелов и вида апострофа. */
export const nameKey = (name: string): string =>
  name
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[ʻʼ‘’`]/g, "'");

export const storeKey = (
  competitorKey: string,
  cityId: string,
  name: string,
): string => [competitorKey, cityId, nameKey(name)].join('\n');

/** Справочники с поиском по названию; действующая запись важнее архивной. */
export class CompetitorDirectory {
  private readonly chains = new Map<string, DirectoryChain>();
  private readonly cities = new Map<string, DirectoryCity[]>();
  private readonly stores = new Map<string, DirectoryStore>();
  private readonly ourStores: ReadonlyMap<string, DirectoryOurStore>;

  constructor(rows: CompetitorDirectoryRows) {
    const chainKeys = new Map<string, string>();
    for (const chain of rows.chains) {
      const key = nameKey(chain.name);
      if (this.chains.get(key)?.archived !== false) this.chains.set(key, chain);
      chainKeys.set(chain.id, key);
    }
    for (const city of rows.cities) {
      const names = [city.nameRu, city.nameUz, city.nameEn];
      const keys = new Set(
        names.filter((name) => name !== null).map((name) => nameKey(name)),
      );
      for (const key of keys) {
        this.cities.set(key, [...(this.cities.get(key) ?? []), city]);
      }
    }
    for (const store of rows.stores) {
      const chainKey = chainKeys.get(store.chainId);
      // Маркеты архивного тёзки действующего конкурента не считаются его маркетами.
      if (
        chainKey === undefined ||
        this.chains.get(chainKey)?.id !== store.chainId
      ) {
        continue;
      }
      const key = storeKey(chainKey, store.cityId, store.name);
      if (this.stores.get(key)?.archived !== false) this.stores.set(key, store);
    }
    this.ourStores = new Map(
      rows.ourStores.map((store) => [store.code, store]),
    );
  }

  chain(name: string): DirectoryChain | undefined {
    return this.chains.get(nameKey(name));
  }

  citiesNamed(name: string): readonly DirectoryCity[] {
    return this.cities.get(nameKey(name)) ?? [];
  }

  store(key: string): DirectoryStore | undefined {
    return this.stores.get(key);
  }

  ourStore(code: string): DirectoryOurStore | undefined {
    return this.ourStores.get(code);
  }
}
