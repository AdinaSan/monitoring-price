import { Fragment, type ReactNode } from "react";

/** Разделитель мета-строки: точка с неразрывным пробелом перед ней остаётся в конце строки, а не уезжает в начало следующей. */
const GLUED_SEPARATOR = " ·";

export interface MetaPartsProps {
  /** Части мета-строки, текст или ссылка; пустые пропускаются. */
  parts: readonly ReactNode[];
}

/**
 * Мета-строка «Самарканд · Самаркандская обл. · K201»: на узком экране (360 px) и в длинных переводах переносится
 * только между частями, а не посреди короткой фразы вроде «2 soat oldin». Часть длиннее строки всё равно переносится
 * внутри себя (`max-w-full`).
 */
export function MetaParts({ parts }: MetaPartsProps) {
  const filled = parts.filter((part) => part !== null && part !== undefined && part !== "");
  return filled.map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? " " : null}
      <span className="inline-block max-w-full">
        {part}
        {index < filled.length - 1 ? GLUED_SEPARATOR : null}
      </span>
    </Fragment>
  ));
}
