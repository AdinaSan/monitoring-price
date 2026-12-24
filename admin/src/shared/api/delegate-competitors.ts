import type { CompetitorsApi } from "./competitors-api";
import type { ResolveApi } from "./delegate";

/** Делегат экрана «Конкуренты»: каждый вызов уходит в актуальную реализацию. */
export function delegateCompetitors(resolve: ResolveApi): CompetitorsApi {
  return {
    listCompetitors: async (query) => (await resolve()).listCompetitors(query),
    createCompetitor: async (body) => (await resolve()).createCompetitor(body),
    addCompetitorStores: async (id, stores) => (await resolve()).addCompetitorStores(id, stores),
    downloadCompetitorsImportTemplate: async () =>
      (await resolve()).downloadCompetitorsImportTemplate(),
    uploadCompetitorsImport: async (file) => (await resolve()).uploadCompetitorsImport(file),
    getCompetitorsImport: async (importId, request) =>
      (await resolve()).getCompetitorsImport(importId, request),
    applyCompetitorsImport: async (importId) => (await resolve()).applyCompetitorsImport(importId),
    discardCompetitorsImport: async (importId) =>
      (await resolve()).discardCompetitorsImport(importId),
  };
}
