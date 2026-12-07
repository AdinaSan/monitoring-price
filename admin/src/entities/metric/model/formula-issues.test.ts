import { ApiError } from "@pm/api-client";
import { describe, expect, it } from "vitest";
import { formulaIssueFromError } from "./formula-issues";

function apiError(code: ApiError["code"], details: ApiError["details"]) {
  return new ApiError({
    status: 422,
    requestId: null,
    body: { code, message_ru: "r", message_uz: "u", message_en: "e", details },
  });
}

describe("formulaIssueFromError: 422 METRIC_FORMULA_INVALID", () => {
  it("достаёт причину, позицию и токен из details", () => {
    const error = apiError("METRIC_FORMULA_INVALID", {
      issue: "unknown_name",
      position: 4,
      token: "price",
    });
    expect(formulaIssueFromError(error)).toEqual({
      issue: "unknown_name",
      position: 4,
      token: "price",
    });
  });

  it("token может быть пустым", () => {
    const error = apiError("METRIC_FORMULA_INVALID", { issue: "empty", position: 0, token: null });
    expect(formulaIssueFromError(error)?.token).toBeNull();
  });

  it("другая ошибка, неизвестная причина или чужие details — null", () => {
    expect(formulaIssueFromError(apiError("METRIC_CODE_TAKEN", { field: "code" }))).toBeNull();
    expect(
      formulaIssueFromError(
        apiError("METRIC_FORMULA_INVALID", { issue: "boom", position: 1, token: null }),
      ),
    ).toBeNull();
    expect(formulaIssueFromError(apiError("METRIC_FORMULA_INVALID", null))).toBeNull();
    expect(formulaIssueFromError(new Error("x"))).toBeNull();
  });
});
