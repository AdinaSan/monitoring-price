import "fake-indexeddb/auto";
import { ApiError, NetworkError } from "@pm/api-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CollectionApi } from "@/shared/api/collection";
import { offlineDb } from "@/shared/lib/offline-db";
import { addDraftPhoto, queuePhoto } from "./photo-queue";
import { drainPhotoQueue } from "./photo-uploader";

const TASK = "task-1";
const blob = () => new Blob(["jpeg"], { type: "image/jpeg" });

async function queued(rowIds: string[]): Promise<string> {
  const id = await addDraftPhoto({ taskId: TASK, blob: blob(), rowIds: [] });
  await queuePhoto(id, rowIds);
  return id;
}

function apiWith(upload: CollectionApi["uploadPhoto"]): CollectionApi {
  const unused = () => Promise.reject(new Error("not used"));
  return {
    getTasks: unused,
    takeTask: unused,
    releaseTask: unused,
    finishTask: unused,
    getRows: unused,
    patchRow: unused,
    markActual: unused,
    getPromoTypes: unused,
    syncRows: unused,
    scanBarcode: unused,
    linkAnalog: unused,
    uploadPhoto: upload,
  };
}

const validation = () =>
  new ApiError({
    status: 422,
    requestId: null,
    body: {
      code: "VALIDATION_FAILED",
      message_ru: "",
      message_uz: "",
      message_en: "",
      details: null,
    },
  });

afterEach(async () => {
  await offlineDb.photos.clear();
});

describe("drainPhotoQueue (WA-4.04/4.05)", () => {
  it("sends photos oldest first, keeps the file for the visit list and skips drafts", async () => {
    const first = await queued(["row-1"]);
    const second = await queued(["row-2", "row-3"]);
    await addDraftPhoto({ taskId: TASK, blob: blob(), rowIds: [] });
    const upload = vi.fn<CollectionApi["uploadPhoto"]>().mockResolvedValue({
      id: "p",
      client_photo_id: null,
      row_ids: [],
      url: "",
      thumb_url: "",
      width: null,
      height: null,
      taken_at: null,
    });
    const sent: string[] = [];
    expect(await drainPhotoQueue(apiWith(upload), (photo) => sent.push(photo.clientPhotoId))).toBe(
      "done",
    );
    expect(sent).toEqual([first, second]);
    expect(upload.mock.calls[1]?.[0].rowIds).toEqual(["row-2", "row-3"]);
    expect((await offlineDb.photos.get(first))?.status).toBe("sent");
  });

  it("keeps the photo queued when the network fails", async () => {
    const id = await queued(["row-1"]);
    const upload = vi
      .fn<CollectionApi["uploadPhoto"]>()
      .mockRejectedValue(new NetworkError({ cause: null, requestId: null }));
    expect(await drainPhotoQueue(apiWith(upload), () => undefined)).toBe("offline");
    expect(await offlineDb.photos.get(id)).toMatchObject({ status: "pending", attempts: 1 });
  });

  it("marks a rejected photo failed and goes on with the next one", async () => {
    const bad = await queued(["row-1"]);
    const good = await queued(["row-2"]);
    const upload = vi
      .fn<CollectionApi["uploadPhoto"]>()
      .mockRejectedValueOnce(validation())
      .mockResolvedValue({
        id: "p",
        client_photo_id: null,
        row_ids: [],
        url: "",
        thumb_url: "",
        width: null,
        height: null,
        taken_at: null,
      });
    expect(await drainPhotoQueue(apiWith(upload), () => undefined)).toBe("done");
    expect((await offlineDb.photos.get(bad))?.status).toBe("failed");
    expect((await offlineDb.photos.get(good))?.status).toBe("sent");
  });
});
