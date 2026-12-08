import { useQuery } from "@tanstack/react-query";
import { DEFAULT_LOCALE, type Locale } from "@pm/i18n";
import type { HelpSlug } from "./articles";

/** Тексты статей лежат в сборке (`?raw`): каждый язык и статья — свой ленивый чанк. */
const CONTENT = import.meta.glob<string>("../content/*/*.md", {
  query: "?raw",
  import: "default",
});

function loaderOf(locale: Locale, slug: HelpSlug) {
  return CONTENT[`../content/${locale}/${slug}.md`];
}

/** Текст статьи на языке интерфейса; нет перевода — русский. */
export async function loadArticle(locale: Locale, slug: HelpSlug): Promise<string> {
  const load = loaderOf(locale, slug) ?? loaderOf(DEFAULT_LOCALE, slug);
  if (load === undefined) throw new Error(`Нет статьи «${slug}»`);
  return load();
}

export function useArticle(locale: Locale, slug: HelpSlug) {
  return useQuery({
    queryKey: ["help-article", locale, slug],
    queryFn: () => loadArticle(locale, slug),
    staleTime: Infinity,
  });
}
