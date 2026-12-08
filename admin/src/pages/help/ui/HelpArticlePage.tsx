import { appIcons, Button, Icon, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";
import { useLocale } from "@/shared/i18n";
import { helpPath } from "@/shared/config/routes";
import { QueryErrorState } from "@/shared/ui";
import { useArticle } from "../model/article-content";
import { DEFAULT_HELP_SLUG, helpPdfUrl, isHelpSlug, type HelpSlug } from "../model/articles";
import { ArticleMarkdown } from "./ArticleMarkdown";

/** Статья «Обучения» на языке интерфейса и кнопка «Скачать PDF» — тот же текст файлом для пересылки. */
export function HelpArticlePage() {
  const { slug } = useParams();
  if (!isHelpSlug(slug)) return <Navigate to={helpPath(DEFAULT_HELP_SLUG)} replace />;
  return <Article slug={slug} />;
}

function Article({ slug }: { slug: HelpSlug }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const article = useArticle(locale, slug);

  return (
    // Колонка статьи одной ширины с текстом: «Скачать PDF» встаёт по правому краю статьи, а не экрана.
    <article className="@container flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <Button asChild variant="secondary">
          <a href={helpPdfUrl(locale, slug)} download={`${t(`help.articles.${slug}`)}.pdf`}>
            <Icon icon={appIcons.download} />
            {t("help.download_pdf")}
          </a>
        </Button>
      </div>
      {article.isPending ? <Skeleton className="h-96" /> : null}
      {article.error ? (
        <QueryErrorState error={article.error} onRetry={() => void article.refetch()} />
      ) : null}
      {article.data !== undefined ? <ArticleMarkdown source={article.data} /> : null}
    </article>
  );
}
