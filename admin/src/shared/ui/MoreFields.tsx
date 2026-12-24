import {
  appIcons,
  Button,
  cn,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Icon,
} from "@pm/ui";
import { useState, type ReactNode } from "react";

interface MoreFieldsProps {
  /** Текст ссылки: «Штрихкод, бренд, номер категории». */
  label: string;
  /** Поля уже заполнены: показать сразу. */
  filled: boolean;
  /** В полях ошибка: скрывать их нельзя. */
  invalid: boolean;
  children: ReactNode;
}

/** Редкие поля формы открываются по ссылке и не занимают место; заполненные и с ошибкой видны сразу. */
export function MoreFields({ label, filled, invalid, children }: MoreFieldsProps) {
  const [opened, setOpened] = useState(filled);
  const open = opened || invalid;
  return (
    <Collapsible open={open} onOpenChange={setOpened} className="flex flex-col gap-4">
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="self-start px-0 text-left">
          <Icon
            icon={appIcons.chevronDown}
            className={cn("transition-transform", open ? "" : "-rotate-90")}
          />
          {label}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}
