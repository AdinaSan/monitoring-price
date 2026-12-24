// @pm/ui — публичный API кита. Импортируйте только отсюда: `import { Button } from "@pm/ui"`.

// Утилиты
export { cn } from "./lib/cn";
export { getInitials } from "./lib/initials";
export { matchesSearch, normalizeSearchText } from "./lib/search-text";
export { APP_LOCALES, INTL_LOCALE_TAG, formatDate, type AppLocale } from "./lib/locales";

// Иконки
export { appIcons, type AppIconName } from "./icons/app-icons";
export {
  ICON_STROKE_WIDTH,
  Icon,
  type IconProps,
  type IconSize,
  type IconTone,
} from "./icons/icon";

// Хуки и режим
export { ResponsiveModeProvider, type ResponsiveModeProviderProps } from "./hooks/responsive-mode";
export { useResponsiveMode, type ResponsiveMode } from "./hooks/responsive-mode-context";
export { useControllableState } from "./hooks/use-controllable-state";
export { useIsCompact } from "./hooks/use-is-compact";
export { useIsMobile } from "./hooks/use-is-mobile";
export { useMediaQuery } from "./hooks/use-media-query";
export { UiProvider, type UiProviderProps } from "./components/ui-provider";

// Кнопки и формы
export { Button, type ButtonProps } from "./components/button";
export { buttonVariants, type ButtonVariantProps } from "./components/button-variants";
export { IconButton, type IconButtonProps } from "./components/icon-button";
export { Spinner, type SpinnerProps } from "./components/spinner";
export { Input, type InputProps } from "./components/input";
export { Textarea } from "./components/textarea";
export { Label } from "./components/label";
export { Field, type FieldProps } from "./components/field";
export { Checkbox } from "./components/checkbox";
export { RadioGroup, RadioGroupItem } from "./components/radio-group";
export {
  ChoiceCheckbox,
  ChoiceGroup,
  ChoiceList,
  type ChoiceCheckboxProps,
  type ChoiceGroupProps,
  type ChoiceOption,
} from "./components/choice";
export { Switch } from "./components/switch";
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "./components/select";
export { Segment, type SegmentOption, type SegmentProps } from "./components/segment";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/tabs";
export { LangSwitch, type LangOption, type LangSwitchProps } from "./components/lang-switch";
export { Calendar, type CalendarProps } from "./components/calendar";
export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "./components/command";

// Статусы и данные
export { StatusTag, type StatusTagProps } from "./components/status-tag";
export {
  MARKET_STATUSES,
  SKU_STATUSES,
  type MarketStatus,
  type SkuRowStatus,
  type StatusTagStatus,
} from "./components/status-tag-statuses";
export { CountBadge } from "./components/count-badge";
export { ProgressBar, type ProgressBarProps } from "./components/progress-bar";
export { TimerRing, type TimerRingProps } from "./components/timer-ring";
export { Avatar, type AvatarProps } from "./components/avatar";
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./components/card";
export {
  GroupList,
  GroupListItem,
  GroupListTitle,
  type GroupListItemProps,
  type GroupListProps,
} from "./components/group-list";
export {
  Table,
  TableBody,
  TableCaption,
  TableCard,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  type TableRowProps,
} from "./components/table";
export { Skeleton } from "./components/skeleton";
export { Separator } from "./components/separator";
export { ScrollArea, ScrollBar } from "./components/scroll-area";
export { Banner, type BannerProps, type BannerVariant } from "./components/banner";
export { EmptyState, type EmptyStateProps } from "./components/empty-state";
export { Logo, type LogoProps } from "./components/logo";

// Всплывающие слои (база; экраны используют адаптивные обёртки ниже)
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./components/tooltip";
export {
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "./components/popover";
export { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/collapsible";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./components/dropdown-menu";
export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./components/dialog";
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "./components/alert-dialog";
export {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./components/drawer";
export { Toaster, type ToasterProps } from "./components/toaster";
export { toast } from "sonner";

// Адаптивные обёртки: Dialog/DropdownMenu/Select/Popover на десктопе ↔ шторка снизу на мобильном
export { ResponsiveDialog, type ResponsiveDialogProps } from "./responsive/responsive-dialog";
export { ResponsiveMenu, type ResponsiveMenuProps } from "./responsive/responsive-menu";
export { isMenuAction } from "./responsive/menu-types";
export type { MenuAction, MenuEntry, MenuSeparator } from "./responsive/menu-types";
export {
  ResponsiveSelect,
  type ResponsiveSelectProps,
  type SelectOption,
} from "./responsive/responsive-select";
export {
  ResponsiveMultiSelect,
  type ResponsiveMultiSelectProps,
} from "./responsive/responsive-multi-select";
export { SELECT_SEARCH_THRESHOLD } from "./responsive/select-option";
export { type SelectLabels } from "./responsive/select-labels";
export {
  ResponsiveDatePicker,
  type RangeDatePickerProps,
  type ResponsiveDatePickerProps,
  type SingleDatePickerProps,
} from "./responsive/responsive-date-picker";
export type { DateFormatter } from "./responsive/date-picker-value";
export { ConfirmSheet, type ConfirmSheetProps } from "./responsive/confirm-sheet";
export type { OverlayOpenProps } from "./responsive/types";
export type { DateRange } from "react-day-picker";
export type { LucideIcon } from "lucide-react";
export { reloadOnStaleChunk } from "./lib/reload-on-stale-chunk";
