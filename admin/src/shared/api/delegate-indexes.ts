import type { ResolveApi } from "./delegate";
import type { IndexesApi } from "./indexes-api";

/** Делегат «Индексов» и прошлых волн из Excel. */
export function delegateIndexes(resolve: ResolveApi): IndexesApi {
  return {
    getBasketIndexes: async (query) => (await resolve()).getBasketIndexes(query),
    getIndexReport: async (query) => (await resolve()).getIndexReport(query),
    getCategoryReport: async (query) => (await resolve()).getCategoryReport(query),
    getIndexTrend: async (query) => (await resolve()).getIndexTrend(query),
    getIndexContributions: async (query) => (await resolve()).getIndexContributions(query),
    getMarketMedian: async (query) => (await resolve()).getMarketMedian(query),
    recalculatePi: async (waveId) => (await resolve()).recalculatePi(waveId),
    listHistoryWaves: async (query) => (await resolve()).listHistoryWaves(query),
    deleteHistoryWave: async (id) => (await resolve()).deleteHistoryWave(id),
    downloadHistoryImportTemplate: async () => (await resolve()).downloadHistoryImportTemplate(),
    uploadHistoryImport: async (upload) => (await resolve()).uploadHistoryImport(upload),
    getHistoryImport: async (importId, request) =>
      (await resolve()).getHistoryImport(importId, request),
    applyHistoryImport: async (importId) => (await resolve()).applyHistoryImport(importId),
    discardHistoryImport: async (importId) => (await resolve()).discardHistoryImport(importId),
  };
}
