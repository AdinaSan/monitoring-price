import { useMutation } from "@tanstack/react-query";
import { useReadSkuCodesFile } from "@/entities/basket";
import { loadSkusByIds } from "@/entities/catalog";
import type { SkuCodesFileResult } from "@/shared/api";
import { toChosen, type ChosenSku } from "./goods";

/** Файл с кодами → найденные SKU с категориями: ответ сервера категорий не содержит. */
export function useSkuFile() {
  const read = useReadSkuCodesFile();
  return useMutation<{ result: SkuCodesFileResult; skus: ChosenSku[] }, Error, File>({
    mutationFn: async (file) => {
      const result = await read.mutateAsync(file);
      const known = new Map(
        (await loadSkusByIds(result.items.map((item) => item.id))).map((sku) => [sku.id, sku]),
      );
      // Порядок файла сохраняется: он станет порядком списка.
      const skus = result.items.map((item) => {
        const sku = known.get(item.id);
        return sku ? toChosen(sku) : { id: item.id, categoryId: null };
      });
      return { result, skus };
    },
  });
}
