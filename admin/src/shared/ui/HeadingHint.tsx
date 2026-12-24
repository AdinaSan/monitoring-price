import type { ReactNode } from "react";
import { InfoHint } from "./InfoHint";

interface HeadingHintProps {
  /** Заголовок раздела или блока: наведение на него открывает пояснение. */
  heading: ReactNode;
  /** Заголовок окошка и подпись кнопки «i». */
  title: string;
  /** Пояснение: одна или несколько строк. */
  children: ReactNode;
}

/**
 * Пояснение к разделу вместо постоянной серой плашки: текст виден при наведении на заголовок
 * (на телефоне — по нажатию на «i»), и не занимает место на экране.
 */
export function HeadingHint({ heading, title, children }: HeadingHintProps) {
  return (
    <InfoHint title={title} label={title} heading={heading}>
      {children}
    </InfoHint>
  );
}
