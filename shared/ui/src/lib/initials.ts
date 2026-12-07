const MAX_INITIALS = 2;

/** «Азиз Каримов» → «АК»; «Малика» → «М». Узбекские oʻ/gʻ сохраняются как первая буква. */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, MAX_INITIALS)
    .map((part) => Array.from(part)[0]?.toLocaleUpperCase() ?? "")
    .join("");
}
