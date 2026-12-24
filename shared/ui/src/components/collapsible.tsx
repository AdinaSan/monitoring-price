import { Collapsible as CollapsiblePrimitive } from "radix-ui";

/** Сворачиваемый блок (shadcn Collapsible): триггер сообщает состояние через `aria-expanded`, закрытое содержимое не рендерится. */
export const Collapsible = CollapsiblePrimitive.Root;
export const CollapsibleTrigger = CollapsiblePrimitive.Trigger;
export const CollapsibleContent = CollapsiblePrimitive.Content;
