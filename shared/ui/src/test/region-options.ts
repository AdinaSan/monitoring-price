import type { SelectOption } from "../responsive/select-option";

type RegionId =
  | "tashkent-city"
  | "andijan"
  | "bukhara"
  | "fergana"
  | "jizzakh"
  | "namangan"
  | "navoi"
  | "samarkand"
  | "surkhandarya"
  | "khorezm";

/** Десять регионов (больше порога поиска) с названиями на трёх языках. */
export const REGION_OPTIONS: SelectOption<RegionId>[] = [
  { value: "tashkent-city", label: "г. Ташкент", keywords: ["Toşkent şahri", "Tashkent City"] },
  { value: "andijan", label: "Андижанская обл.", keywords: ["Andijon viloyati", "Andijan Region"] },
  { value: "bukhara", label: "Бухарская обл.", keywords: ["Buxoro viloyati", "Bukhara Region"] },
  { value: "fergana", label: "Ферганская обл.", keywords: ["Fargʼona viloyati", "Fergana Region"] },
  { value: "jizzakh", label: "Джизакская обл.", keywords: ["Jizzax viloyati", "Jizzakh Region"] },
  { value: "namangan", label: "Наманганская обл.", keywords: ["Namangan viloyati"] },
  { value: "navoi", label: "Навоийская обл.", keywords: ["Navoiy viloyati", "Navoi Region"] },
  { value: "samarkand", label: "Самаркандская обл.", keywords: ["Samarqand viloyati"] },
  { value: "surkhandarya", label: "Сурхандарьинская обл.", keywords: ["Surxondaryo viloyati"] },
  { value: "khorezm", label: "Хорезмская обл.", keywords: ["Xorazm viloyati", "Khorezm Region"] },
];

export const SHORT_OPTIONS: SelectOption<"active" | "archived">[] = [
  { value: "active", label: "Активные" },
  { value: "archived", label: "Архив" },
];
