import { describe, expect, it } from "vitest";
import { mockError } from "@/shared/api/mock/errors";
import { i18n } from "@/shared/i18n";
import { assignmentErrorText } from "./assignment-error";

const MESSAGES = { ru: "Нельзя", uz: "Boʻlmaydi", en: "No" };

describe("assignmentErrorText", () => {
  it("names the reason of ASSIGNMENT_OPERATOR_NOT_ELIGIBLE", () => {
    const error = mockError(422, "ASSIGNMENT_OPERATOR_NOT_ELIGIBLE", MESSAGES, {
      reason: "other_region",
    });
    expect(assignmentErrorText(error, i18n.t, "ru")).toBe(
      i18n.t("operator_markets.not_eligible_other_region"),
    );
  });

  it("falls back to the server message for other errors", () => {
    const error = mockError(409, "WAVE_CLOSED", MESSAGES);
    expect(assignmentErrorText(error, i18n.t, "ru")).toBe(MESSAGES.ru);
  });
});
