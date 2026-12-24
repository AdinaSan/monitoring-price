import type { AdminApi } from "./admin-api";
import type { CatalogApi } from "./catalog-api";
import type { LocationsApi } from "./locations-api";
import type { SettingsApi } from "./settings-api";

/** Как получить реализацию: в приложении она грузится динамически (мок или реальная), в тестах подменяется. */
export type ResolveApi = () => Promise<AdminApi>;

/** Делегат справочника SKU: каждый вызов уходит в актуальную реализацию. */
export function delegateCatalog(resolve: ResolveApi): CatalogApi {
  return {
    listCategories: async (query) => (await resolve()).listCategories(query),
    createCategory: async (body) => (await resolve()).createCategory(body),
    updateCategory: async (id, body) => (await resolve()).updateCategory(id, body),
    archiveCategory: async (id) => (await resolve()).archiveCategory(id),
    restoreCategory: async (id) => (await resolve()).restoreCategory(id),
    getSkuSets: async () => (await resolve()).getSkuSets(),
    listSkus: async (query) => (await resolve()).listSkus(query),
    createSku: async (body) => (await resolve()).createSku(body),
    updateSku: async (id, body) => (await resolve()).updateSku(id, body),
    archiveSku: async (id) => (await resolve()).archiveSku(id),
    restoreSku: async (id) => (await resolve()).restoreSku(id),
  };
}

/** Делегат регионов, городов, сетей, маркетов и наших магазинов. */
export function delegateLocations(resolve: ResolveApi): LocationsApi {
  return {
    listRegionsAdmin: async (status) => (await resolve()).listRegionsAdmin(status),
    createRegion: async (body) => (await resolve()).createRegion(body),
    updateRegion: async (id, body) => (await resolve()).updateRegion(id, body),
    archiveRegion: async (id) => (await resolve()).archiveRegion(id),
    restoreRegion: async (id) => (await resolve()).restoreRegion(id),
    listCities: async (query) => (await resolve()).listCities(query),
    createCity: async (body) => (await resolve()).createCity(body),
    updateCity: async (id, body) => (await resolve()).updateCity(id, body),
    archiveCity: async (id) => (await resolve()).archiveCity(id),
    restoreCity: async (id) => (await resolve()).restoreCity(id),
    listChains: async (query) => (await resolve()).listChains(query),
    createChain: async (body) => (await resolve()).createChain(body),
    updateChain: async (id, body) => (await resolve()).updateChain(id, body),
    archiveChain: async (id) => (await resolve()).archiveChain(id),
    restoreChain: async (id) => (await resolve()).restoreChain(id),
    listStores: async (query) => (await resolve()).listStores(query),
    getStore: async (id) => (await resolve()).getStore(id),
    createStore: async (body) => (await resolve()).createStore(body),
    updateStore: async (id, body) => (await resolve()).updateStore(id, body),
    archiveStore: async (id) => (await resolve()).archiveStore(id),
    restoreStore: async (id) => (await resolve()).restoreStore(id),
    pairStore: async (id, ourStoreId) => (await resolve()).pairStore(id, ourStoreId),
    unpairStore: async (id) => (await resolve()).unpairStore(id),
    setStoreRole: async (id, body) => (await resolve()).setStoreRole(id, body),
    listOurStores: async (query) => (await resolve()).listOurStores(query),
    getOurStore: async (id) => (await resolve()).getOurStore(id),
    createOurStore: async (body) => (await resolve()).createOurStore(body),
    updateOurStore: async (id, body) => (await resolve()).updateOurStore(id, body),
    archiveOurStore: async (id) => (await resolve()).archiveOurStore(id),
    restoreOurStore: async (id) => (await resolve()).restoreOurStore(id),
    listOurStorePrices: async (id, query) => (await resolve()).listOurStorePrices(id, query),
    listOurStorePriceGaps: async (id, query) => (await resolve()).listOurStorePriceGaps(id, query),
    upsertOurStorePrices: async (id, items) => (await resolve()).upsertOurStorePrices(id, items),
    removeOurStorePrice: async (id, itemId) => (await resolve()).removeOurStorePrice(id, itemId),
  };
}

/** Делегат параметров системы и типов промо. */
export function delegateSettings(resolve: ResolveApi): SettingsApi {
  return {
    listParameters: async () => (await resolve()).listParameters(),
    updateParameter: async (key, value) => (await resolve()).updateParameter(key, value),
    listPromoTypes: async (archive) => (await resolve()).listPromoTypes(archive),
    createPromoType: async (body) => (await resolve()).createPromoType(body),
    updatePromoType: async (id, body) => (await resolve()).updatePromoType(id, body),
    reorderPromoTypes: async (ids) => (await resolve()).reorderPromoTypes(ids),
    deletePromoType: async (id) => (await resolve()).deletePromoType(id),
    restorePromoType: async (id) => (await resolve()).restorePromoType(id),
  };
}
