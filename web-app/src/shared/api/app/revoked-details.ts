import { z } from "zod";

/**
 * `details` ошибки `OPERATOR_REVOKED`: контакт менеджера региона или суперадмина.
 * В OpenAPI `details` — произвольный объект, поэтому форму проверяем в рантайме.
 */
export const revokedDetailsSchema = z.object({
  contact: z.object({ name: z.string(), phone: z.string().nullable() }),
});

export type RevokedContact = z.infer<typeof revokedDetailsSchema>["contact"];
