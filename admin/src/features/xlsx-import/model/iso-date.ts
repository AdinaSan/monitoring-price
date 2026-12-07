const PAD = 2;
const pad = (value: number) => String(value).padStart(PAD, "0");

/** Локальная дата → `YYYY-MM-DD` (без сдвига часового пояса). */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `YYYY-MM-DD` → локальная дата; пусто или мусор → `undefined`. */
export function fromIsoDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

export function today(): string {
  return toIsoDate(new Date());
}
