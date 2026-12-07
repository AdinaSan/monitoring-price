const pad = (value: number) => String(value).padStart(2, "0");

/** «2027-01-20» → дата в местном времени (без сдвига часового пояса); пусто или неверно — `undefined`. */
export function parseIsoDate(text: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return undefined;
  const [, year, month, day] = match.map(Number);
  if (year === undefined || month === undefined || day === undefined) return undefined;
  return new Date(year, month - 1, day);
}

/** Дата из календаря → «2027-01-20» (как ждёт API). */
export function toIsoDate(date: Date): string {
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
