import { ApiError, createApiClient } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { COLLECTION_ERROR, taskLockedDetailsSchema } from "../contracts/collection";
import { hasCollectionCode, readErrorDetails } from "./errors";
import { createHttpCollectionApi } from "./http-collection-api";

const BASE_URL = "https://api.test";
const TOKEN = "tok-1";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Настоящий клиент на поддельном fetch: запоминает запросы, отвечает по очереди. */
function setup(...responses: Response[]) {
  const seen: Request[] = [];
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    seen.push(new Request(input, init));
    const next = responses.shift();
    return Promise.resolve(next ?? json({}, 500));
  };
  const api = createHttpCollectionApi(
    createApiClient({ baseUrl: BASE_URL, auth: { getToken: () => TOKEN }, fetch: fetchImpl }),
  );
  return { api, seen };
}

const TASKS = {
  active_task_id: null,
  assigned: [],
  free: [],
  lock_duration_minutes: 180,
  lock_reminder_minutes: 15,
};

describe("HTTP collection API on the generated client", () => {
  it("GET /app/tasks with the Bearer token", async () => {
    const { api, seen } = setup(json(TASKS));
    await expect(api.getTasks()).resolves.toEqual(TASKS);
    expect(seen[0]?.method).toBe("GET");
    expect(seen[0]?.url).toBe(`${BASE_URL}/api/v1/app/tasks`);
    expect(seen[0]?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
  });

  it("PATCH /app/rows/{id} sends the Idempotency-Key and the body", async () => {
    const { api, seen } = setup(json({ id: "r1" }));
    await api.patchRow(
      "r1",
      { version: 3, availability: "in", shelf_price: 14_500, comment: null },
      "key-1",
    );
    const request = seen[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.url).toBe(`${BASE_URL}/api/v1/app/rows/r1`);
    expect(request?.headers.get("Idempotency-Key")).toBe("key-1");
    await expect(request?.json()).resolves.toMatchObject({ version: 3, shelf_price: 14_500 });
  });

  it("409 TASK_LOCKED becomes an ApiError with readable details", async () => {
    const details = {
      locked_by_name: "Шахзод Р.",
      done: 64,
      total: 120,
      expires_at: "2027-01-12T10:00:00Z",
    };
    const { api } = setup(
      json(
        {
          code: "TASK_LOCKED",
          message_ru: "Маркет занят",
          message_uz: "Band",
          message_en: "Busy",
          details,
        },
        409,
      ),
    );
    const error: unknown = await api
      .takeTask("t1", { release_current: false })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(hasCollectionCode(error, COLLECTION_ERROR.TASK_LOCKED)).toBe(true);
    if (hasCollectionCode(error, COLLECTION_ERROR.TASK_LOCKED)) {
      expect(readErrorDetails(error, taskLockedDetailsSchema)).toEqual(details);
    }
  });
});
