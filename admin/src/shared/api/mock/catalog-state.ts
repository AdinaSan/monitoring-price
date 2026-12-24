import type { Category, Sku } from "../types";
import { seedCategories, seedSkus } from "./catalog-seed";

/** Справочник мока, общий для каталога и «Цен и продаж». */
export interface CatalogState {
  categories: Category[];
  skus: Sku[];
}

export function seedCatalog(): CatalogState {
  const categories = seedCategories();
  return { categories, skus: seedSkus(categories) };
}
