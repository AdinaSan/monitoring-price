import { Tabs as TabsPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export function Tabs({ className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  );
}

/** Ряд вкладок с линией `border`; на узком экране прокручивается по горизонтали. */
export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "flex gap-6 overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none]",
        className,
      )}
      {...props}
    />
  );
}

/** Вкладка как пункт навигации шапки: неактивная `text-secondary`, активная — `ink`, жирная, подчёркнута 2px. */
export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "-mb-px inline-flex min-h-tap shrink-0 cursor-pointer items-center gap-1.5 border-b-2 border-transparent text-body whitespace-nowrap text-text-secondary",
        "hover:text-ink focus-visible:focus-ring-inset",
        "data-[state=active]:border-border-strong data-[state=active]:font-bold data-[state=active]:text-ink",
        "disabled:cursor-default disabled:text-text-tertiary",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("focus-visible:focus-ring", className)}
      {...props}
    />
  );
}
