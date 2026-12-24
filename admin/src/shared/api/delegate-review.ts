import type { ResolveApi } from "./delegate";
import type { ReviewApi } from "./review-api";

/** Делегат «Проверки». */
export function delegateReview(resolve: ResolveApi): ReviewApi {
  return {
    listReviewStores: async (query) => (await resolve()).listReviewStores(query),
    listReviewRows: async (taskId, filter) => (await resolve()).listReviewRows(taskId, filter),
    getRowHistory: async (rowId) => (await resolve()).getRowHistory(rowId),
    acceptRow: async (rowId, body) => (await resolve()).acceptRow(rowId, body),
    returnRow: async (rowId, body) => (await resolve()).returnRow(rowId, body),
    thankRow: async (rowId, body) => (await resolve()).thankRow(rowId, body),
    acceptRows: async (body) => (await resolve()).acceptRows(body),
    sendToApproval: async (taskId, version, acceptNotMarked) =>
      (await resolve()).sendToApproval(taskId, version, acceptNotMarked),
    approveStore: async (taskId, version, acceptNotMarked) =>
      (await resolve()).approveStore(taskId, version, acceptNotMarked),
  };
}
