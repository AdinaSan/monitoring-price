/**
 * Короткое описание ошибки драйвера для health-ответа.
 * Drizzle оборачивает ошибку pg в «Failed query: …» (исходная — в `cause`),
 * а отказ соединения приходит как AggregateError с пустым message и кодом в `code`.
 */
export function describeDriverError(error: unknown): string {
  const root =
    error instanceof Error && error.cause instanceof Error
      ? error.cause
      : error;
  if (!(root instanceof Error)) {
    return String(root);
  }
  if (root.message) {
    return root.message;
  }
  return 'code' in root && typeof root.code === 'string'
    ? root.code
    : root.name;
}
