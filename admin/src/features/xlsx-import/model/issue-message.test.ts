import { describe, expect, it } from "vitest";
import type { ImportIssue } from "@/shared/api";
import { i18n } from "@/shared/i18n";
import { issueText, issueWhere } from "./issue-message";

const issue = (patch: Partial<ImportIssue>): ImportIssue => ({
  severity: "error",
  code: "must_be_positive",
  column: "our_price",
  header: "Розн цена Korzinka",
  cell: "G14",
  params: {},
  ...patch,
});

describe("Текст замечания по коду и параметрам", () => {
  const ru = i18n.getFixedT("ru");
  const uz = i18n.getFixedT("uz");
  const en = i18n.getFixedT("en");

  it("подставляет заголовок колонки и параметры на каждом языке", () => {
    const dup = issue({
      code: "duplicate_in_file",
      header: null,
      params: { code: "104233", first_row: 12 },
    });
    expect(issueText(ru, dup)).toBe("Код 104233 повторяется (также в строке 12)");
    expect(issueText(uz, dup)).toBe("104233 kodi takrorlangan (12-qatorda ham)");
    expect(issueText(en, dup)).toBe("Code 104233 is repeated (also in row 12)");
    expect(issueText(ru, issue({}))).toBe("«Розн цена Korzinka»: должно быть больше 0");
  });

  it("значение, которого сервер не отдал (коммерческая колонка), заменяется прочерком", () => {
    expect(issueText(ru, issue({ code: "invalid_number" }))).toBe(
      "«Розн цена Korzinka»: не число (—)",
    );
  });

  it("адрес: строка и ячейка; для замечания к файлу — только ячейка или пусто", () => {
    expect(issueWhere(ru, 14, issue({}))).toBe("Строка 14, ячейка G14");
    expect(issueWhere(ru, null, issue({ cell: null }))).toBe("");
  });
});
