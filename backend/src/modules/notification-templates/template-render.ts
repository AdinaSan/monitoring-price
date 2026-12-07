const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g;

/** Подставляет значения в `{{name}}`; переменная без значения становится пустой строкой. */
export function renderTemplate(
  text: string,
  values: Readonly<Record<string, string>>,
): string {
  return text.replace(
    PLACEHOLDER,
    (_match, name: string) => values[name] ?? '',
  );
}
