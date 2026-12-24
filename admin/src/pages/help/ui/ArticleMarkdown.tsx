import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import Markdown, { type Components } from "react-markdown";
import { Link } from "react-router";
import remarkGfm from "remark-gfm";
import { PageTitle } from "@/shared/ui";

/** Внутренняя ссылка на раздел админки (`/settings/roles`) — переход без перезагрузки. */
const INTERNAL_LINK = /^\/(?!\/)/;

/**
 * Размер скриншотов статей (`help:screenshots`, экран 390×780 с двойной плотностью). Браузер заранее
 * оставляет под картинку место: текст не прыгает, а снимки ниже экрана грузятся только при прокрутке.
 */
const SCREENSHOT_SIZE = { width: 780, height: 1560 } as const;

/** Разметка статьи в стилях дизайн-системы: заголовки, списки, таблицы, скриншоты, ссылки. */
const COMPONENTS: Components = {
  h1: ({ children }) => <PageTitle size="sub">{children}</PageTitle>,
  h2: ({ children }) => (
    <h2 className="mt-6 text-section-title text-balance break-words">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-4 text-body-strong">{children}</h3>,
  p: ({ children }) => <p className="text-body text-pretty">{children}</p>,
  ul: ({ children }) => (
    <ul className="flex list-disc flex-col gap-2 pl-6 text-body">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="flex list-decimal flex-col gap-2 pl-6 text-body">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="flex flex-col gap-2 rounded-card bg-surface-1 px-4 py-3 text-body">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) =>
    href !== undefined && INTERNAL_LINK.test(href) ? (
      <Link to={href} className="underline underline-offset-2 focus-visible:focus-ring">
        {children}
      </Link>
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-2 focus-visible:focus-ring"
      >
        {children}
      </a>
    ),
  img: ({ src, alt }) => (
    <img
      src={typeof src === "string" ? src : undefined}
      alt={alt ?? ""}
      loading="lazy"
      {...SCREENSHOT_SIZE}
      className="h-auto w-full max-w-sm rounded-card border border-border print:w-1/2 print:break-inside-avoid"
    />
  ),
  table: ({ children }) => (
    // Таблица шире экрана прокручивается: область фокусируется с клавиатуры (WCAG, axe).
    <div
      tabIndex={0}
      className="overflow-x-auto rounded-card border border-border focus-visible:focus-ring"
    >
      <Table>{children}</Table>
    </div>
  ),
  thead: ({ children }) => <TableHeader>{children}</TableHeader>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children }) => <TableHead>{children}</TableHead>,
  td: ({ children }) => <TableCell className="align-top whitespace-normal">{children}</TableCell>,
  hr: () => <hr className="my-2 border-border" />,
};

export function ArticleMarkdown({ source }: { source: string }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {source}
      </Markdown>
    </div>
  );
}
