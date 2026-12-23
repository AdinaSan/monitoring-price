import type { AppOperator, AppSession } from "../types";
import type { RevokedContact } from "../revoked-details";

export const MOCK_OPERATOR: AppOperator = {
  id: "0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5a6b",
  full_name: "Дилноза Юсупова",
  language: "uz",
  regions: [
    {
      id: "0194a1b2-0000-7000-8000-000000000001",
      name_ru: "Ташкент",
      name_uz: "Toşkent",
      name_en: "Tashkent",
    },
  ],
};

export const MOCK_CONTACT: RevokedContact = { name: "Азиз Каримов", phone: "+998901234567" };

export const MOCK_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function buildMockSession(token: string, operator: AppOperator): AppSession {
  return {
    token,
    expires_at: new Date(Date.now() + MOCK_SESSION_TTL_MS).toISOString(),
    operator,
  };
}
