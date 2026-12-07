import { queryOptions, useQuery } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";

export const mySessionsQueryOptions = queryOptions({
  queryKey: ["my-sessions"],
  queryFn: () => adminApi.listSessions(),
});

/** Мои активные сеансы (`GET /admin/me/sessions`). */
export function useMySessions() {
  return useQuery(mySessionsQueryOptions);
}
