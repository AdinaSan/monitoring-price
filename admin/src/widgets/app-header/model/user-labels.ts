/** «Рустам Саидов» → «Рустам С.» для узкого места в шапке. */
export function shortName(fullName: string): string {
  const [first, ...rest] = fullName.trim().split(/\s+/);
  const last = rest.at(-1);
  return first && last ? `${first} ${last.charAt(0)}.` : (first ?? "");
}
