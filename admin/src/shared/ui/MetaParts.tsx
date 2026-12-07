import { Fragment } from "react";

/** Разделитель мета-строки: точка с неразрывным пробелом перед ней остаётся в конце строки, а не уезжает в начало следующей. */
const GLUED_SEPARATOR = " ·";

export interface MetaPartsProps {
  /** Части мета-строки; пустые пропускаются. */
  parts: readonly (string | null | undefined)[];
}

/**
 * Мета-строка «Самарканд · Самаркандская обл. · K201»: на узком экране (360 px) и в длинных переводах переносится
 * только между частями, а не посреди короткой фразы вроде «2 soat oldin». Часть длиннее строки всё равно переносится
 * внутри себя (`max-w-full`).
 */
export function MetaParts({ parts }: MetaPartsProps) {
  const filled = parts.filter(
    (part): part is string => part !== null && part !== undefined && part !== "",
  );
  return filled.map((part, index) => (
    <Fragment key={`${String(index)}-${part}`}>
      {index > 0 ? " " : null}
      <span className="inline-block max-w-full">
        {part}
        {index < filled.length - 1 ? GLUED_SEPARATOR : null}
      </span>
    </Fragment>
  ));
}
