import { useSearchParams } from "react-router";
import { DEFAULT_SKU_FILTER, parseSkuFilter, type SkuFilter } from "@/entities/sku";

const FILTER_PARAM = "status";
const QUERY_PARAM = "q";

/** Строка адреса списка с поиском (`?q=…`): сканер без связи передаёт штрихкод в поиск по списку. */
export function skuListSearch(query: string): string {
  return `?${new URLSearchParams({ [QUERY_PARAM]: query }).toString()}`;
}

/**
 * Фильтр и поиск списка SKU лежат в адресе (`?status=attention&q=молоко`): переживают переход в карточку и назад,
 * а «Следующий SKU» в карточке идёт по тому же списку. Правки заменяют запись истории, а не засоряют её.
 */
export function useSkuFilterParams() {
  const [params, setParams] = useSearchParams();
  const filter = parseSkuFilter(params.get(FILTER_PARAM));
  const query = params.get(QUERY_PARAM) ?? "";

  const update = (key: string, value: string | null) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };

  return {
    filter,
    query,
    /** Строка поиска адреса (`?status=…`) для ссылок в карточку SKU и обратно. */
    search: params.toString() === "" ? "" : `?${params.toString()}`,
    setFilter: (next: SkuFilter) => update(FILTER_PARAM, next === DEFAULT_SKU_FILTER ? null : next),
    setQuery: (next: string) => update(QUERY_PARAM, next),
    reset: () => setParams({}, { replace: true }),
  };
}
