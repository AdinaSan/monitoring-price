import type { ResolveApi } from "./delegate";
import type { ExportsApi } from "./exports-api";

/** Делегат выгрузок. */
export function delegateExports(resolve: ResolveApi): ExportsApi {
  return {
    previewExport: async (query) => (await resolve()).previewExport(query),
    createExport: async (body) => (await resolve()).createExport(body),
    listExports: async () => (await resolve()).listExports(),
    downloadExport: async (id) => (await resolve()).downloadExport(id),
    retryExport: async (id) => (await resolve()).retryExport(id),
    revokeExportLinks: async (id) => (await resolve()).revokeExportLinks(id),
  };
}
