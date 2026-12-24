import type { BasketSetupApi } from "./basket-setup-api";
import type { BasketsApi } from "./baskets-api";
import type { ResolveApi } from "./delegate";
import type { ImportsApi } from "./imports-api";

/** Делегат корзин, версий, расписания, конкурентов и маркетов корзины. */
export function delegateBaskets(resolve: ResolveApi): BasketsApi {
  return {
    listBaskets: async (query) => (await resolve()).listBaskets(query),
    listBasketOwnerCandidates: async () => (await resolve()).listBasketOwnerCandidates(),
    getBasket: async (id) => (await resolve()).getBasket(id),
    createBasket: async (body) => (await resolve()).createBasket(body),
    updateBasket: async (id, body) => (await resolve()).updateBasket(id, body),
    archiveBasket: async (id) => (await resolve()).archiveBasket(id),
    restoreBasket: async (id) => (await resolve()).restoreBasket(id),
    putBasketSchedule: async (id, body) => (await resolve()).putBasketSchedule(id, body),
    listBasketCompetitors: async (id) => (await resolve()).listBasketCompetitors(id),
    addBasketCompetitor: async (id, chainId) => (await resolve()).addBasketCompetitor(id, chainId),
    removeBasketCompetitor: async (id, chainId) =>
      (await resolve()).removeBasketCompetitor(id, chainId),
    listBasketStores: async (id, query) => (await resolve()).listBasketStores(id, query),
    bindBasketStores: async (id, selection) => (await resolve()).bindBasketStores(id, selection),
    unbindBasketStores: async (id, selection) =>
      (await resolve()).unbindBasketStores(id, selection),
    listBasketOperators: async (id) => (await resolve()).listBasketOperators(id),
    putBasketOperators: async (id, body) => (await resolve()).putBasketOperators(id, body),
    listBasketRegionStores: async (id) => (await resolve()).listBasketRegionStores(id),
    setBasketRegionStore: async (id, regionId, ourStoreId) =>
      (await resolve()).setBasketRegionStore(id, regionId, ourStoreId),
    removeBasketRegionStore: async (id, regionId) =>
      (await resolve()).removeBasketRegionStore(id, regionId),
    listBasketVersions: async (id, page, pageSize) =>
      (await resolve()).listBasketVersions(id, page, pageSize),
    getBasketVersion: async (id, versionId, query) =>
      (await resolve()).getBasketVersion(id, versionId, query),
    compareBasketVersions: async (id, fromId, toId) =>
      (await resolve()).compareBasketVersions(id, fromId, toId),
    getNextWave: async (id) => (await resolve()).getNextWave(id),
    listNextWaves: async (basketIds) => (await resolve()).listNextWaves(basketIds),
    generateWave: async (id, body) => (await resolve()).generateWave(id, body),
    updateWave: async (id, body) => (await resolve()).updateWave(id, body),
    listWaves: async (query) => (await resolve()).listWaves(query),
  };
}

/** Делегат загрузок xlsx (справочник SKU и версии корзины). */
export function delegateImports(resolve: ResolveApi): ImportsApi {
  return {
    downloadSkuImportTemplate: async () => (await resolve()).downloadSkuImportTemplate(),
    downloadBasketImportTemplate: async () => (await resolve()).downloadBasketImportTemplate(),
    uploadSkuImport: async (file) => (await resolve()).uploadSkuImport(file),
    getSkuImport: async (importId, request) => (await resolve()).getSkuImport(importId, request),
    applySkuImport: async (importId) => (await resolve()).applySkuImport(importId),
    discardSkuImport: async (importId) => (await resolve()).discardSkuImport(importId),
    uploadBasketImport: async (basketId, upload) =>
      (await resolve()).uploadBasketImport(basketId, upload),
    getBasketImport: async (basketId, importId, request) =>
      (await resolve()).getBasketImport(basketId, importId, request),
    applyBasketImport: async (basketId, importId) =>
      (await resolve()).applyBasketImport(basketId, importId),
    discardBasketImport: async (basketId, importId) =>
      (await resolve()).discardBasketImport(basketId, importId),
    importRegionPrices: async (basketId, versionId, file, ourStoreId) =>
      (await resolve()).importRegionPrices(basketId, versionId, file, ourStoreId),
  };
}

/** Делегат мастера корзины и состава из справочника. */
export function delegateBasketSetup(resolve: ResolveApi): BasketSetupApi {
  return {
    setupBasket: async (body) => (await resolve()).setupBasket(body),
    previewComposition: async (body) => (await resolve()).previewComposition(body),
    readSkuCodesFile: async (file) => (await resolve()).readSkuCodesFile(file),
    getBasketComposition: async (id) => (await resolve()).getBasketComposition(id),
    putBasketComposition: async (id, body) => (await resolve()).putBasketComposition(id, body),
    refreshBasketComposition: async (id) => (await resolve()).refreshBasketComposition(id),
    listBasketChosenSkus: async (id) => (await resolve()).listBasketChosenSkus(id),
  };
}
