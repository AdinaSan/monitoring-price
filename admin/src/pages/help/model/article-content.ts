import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_LOCALE, type Locale } from "@pm/i18n";
import { useEffect } from "react";
import { DEFAULT_HELP_SLUG, HELP_SLUGS, type HelpSlug } from "./articles";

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

const articleQuery = (locale: Locale, slug: HelpSlug) =>
  queryOptions({
    queryKey: ["help-article", locale, slug],
    queryFn: () => loadArticle(locale, slug),
    staleTime: Infinity,
    gcTime: Infinity,
  });

export function useArticle(locale: Locale, slug: HelpSlug) {
  return useQuery(articleQuery(locale, slug));
}

/** Открыли раздел — остальные статьи языка (по 1–3 КБ) грузятся сразу: переходы мгновенные и без сети. */
export function usePrefetchArticles(locale: Locale): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    for (const slug of HELP_SLUGS) {
      // Не загрузилась заранее — статья загрузится при открытии, там же покажется ошибка.
      queryClient.query(articleQuery(locale, slug)).catch(() => undefined);
    }
  }, [queryClient, locale]);
}

/** Первая статья раздела заранее: вместе с кодом страницы её грузит каркас админки в фоне. */
export async function preloadDefaultArticle(locale: Locale): Promise<void> {
  await loadArticle(locale, DEFAULT_HELP_SLUG);
}
