import { useMemo } from "react";
import { useActiveCompetitors, useActiveOurStores } from "@/entities/location";
import { useAssignableOperators } from "@/entities/operator";
import type { Directory } from "./plan";
import { competitorsWithoutStores, placeGroups } from "./places";

/** Конкуренты, наши магазины и операторы для мастера; форма открывается, когда загружены все три списка. */
export function useDirectory() {
  const competitors = useActiveCompetitors();
  const ourStores = useActiveOurStores();
  const operators = useAssignableOperators();
  const directory = useMemo<Directory | null>(
    () =>
      competitors.data && ourStores.data && operators.data
        ? {
            groups: placeGroups(competitors.data),
            withoutStores: competitorsWithoutStores(competitors.data),
            ourStores: ourStores.data,
            operators: operators.data,
          }
        : null,
    [competitors.data, ourStores.data, operators.data],
  );
  const queries = [competitors, ourStores, operators];
  return {
    directory,
    error: queries.find((query) => query.error !== null)?.error ?? null,
    retry: () => {
      for (const query of queries) if (query.error) void query.refetch();
    },
  };
}
