import { appIcons, cn, Collapsible, CollapsibleContent, CollapsibleTrigger, Icon } from "@pm/ui";
import { CompactRows, type CompactRowsProps } from "./CompactRows";

interface RowsDisclosureProps extends CompactRowsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showLabel: string;
  hideLabel: string;
}

/** Свёрнутый список строк: сам по себе не занимает экран, открывается по нажатию. */
export function RowsDisclosure({
  open,
  onOpenChange,
  showLabel,
  hideLabel,
  ...list
}: RowsDisclosureProps) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="flex flex-col gap-1">
      <CollapsibleTrigger className="flex min-h-tap cursor-pointer items-center gap-2 self-start rounded-tag text-left text-body-strong focus-visible:focus-ring">
        <Icon
          icon={appIcons.chevronDown}
          className={cn("shrink-0 transition-transform", open && "rotate-180")}
        />
        {open ? hideLabel : showLabel}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CompactRows {...list} />
      </CollapsibleContent>
    </Collapsible>
  );
}
