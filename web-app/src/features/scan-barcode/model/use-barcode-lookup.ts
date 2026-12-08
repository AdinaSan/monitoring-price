import { useMutation } from "@tanstack/react-query";
import { useSessionManager } from "@/entities/session";
import { useCollectionApi } from "@/shared/api/collection";

interface LinkVariables {
  ean: string;
  rowId: string;
}

/**
 * Запросы сканера (`docs/scan-contract.md`): что за штрихкод и «привязать как аналог». Идут через
 * менеджер сессии: 403 `OPERATOR_REVOKED` сразу переводит на экран «Доступ отключён».
 */
export function useBarcodeLookup(taskId: string) {
  const api = useCollectionApi();
  const session = useSessionManager();
  const scan = useMutation({
    mutationFn: (ean: string) => session.run(() => api.scanBarcode(taskId, ean)),
  });
  const link = useMutation({
    mutationFn: ({ ean, rowId }: LinkVariables) =>
      session.run(() => api.linkAnalog(taskId, ean, rowId)),
  });
  return { scan, link };
}
