import { Fragment } from "react";
import { META_SEPARATOR } from "@/shared/config/constants";

/** Неразрывный разделитель внутри части: «·» остаётся в конце строки, а не переносится в начало следующей. */
const GLUED_SEPARATOR = META_SEPARATOR.trimEnd().replace(" ", " ");

export interface MetaPartsProps {
  parts: readonly string[];
}

/**
 * Мета-строка «KVI · 120 из 38 · 2ч осталось»: на узком экране переносится только между частями, а не
 * посреди «2s qoldi» или «12-dek gacha» (WA-4.09). Часть длиннее строки всё равно переносится внутри.
 */
export function MetaParts({ parts }: MetaPartsProps) {
  return parts.map((part, index) => (
    <Fragment key={`${String(index)}-${part}`}>
      {index > 0 ? " " : null}
      <span className="inline-block max-w-full">
        {part}
        {index < parts.length - 1 ? GLUED_SEPARATOR : null}
      </span>
    </Fragment>
  ));
}
