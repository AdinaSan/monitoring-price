import { isNetworkError } from "@pm/api-client";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { paths } from "@/app/routes";
import { FIRST_LOCATION_KEY } from "@/app/telegram/back-navigation";
import { scanHandoffState, type ScanHandoff } from "@/entities/scan";
import { useBarcodeLookup } from "@/features/scan-barcode";
import { skuListSearch, useSkuFilterParams } from "@/features/sku-search";
import { collectionErrorMessage, hasCollectionCode } from "@/shared/api/collection";
import { COLLECTION_ERROR } from "@/shared/api/contracts/collection";
import type { ScanResult } from "@/shared/api/contracts/scan";
import { useLocale } from "@/shared/i18n/use-locale";
import { useOnline } from "@/shared/lib/network";
import { haptics } from "@/shared/lib/telegram";

/** `offline` — проверить код негде, предлагаем поиск по списку; `error` — текст ошибки сервера. */
export type ScanNotice = { kind: "offline"; ean: string | null } | { kind: "error"; text: string };

/**
 * Сценарий сканера (WA-7.02): штрихкод с камеры или вручную → сервер → шторка с результатом →
 * карточка SKU (код из корзины, известный аналог) или «привязать как аналог». Без связи код уходит
 * в поиск по списку задания: там ищутся название, SAP и штрихкоды SKU корзины.
 */
export function useScannerFlow(taskId: string) {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useNavigate();
  const { key } = useLocation();
  const filters = useSkuFilterParams();
  const online = useOnline();
  const lookup = useBarcodeLookup(taskId);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [notice, setNotice] = useState<ScanNotice | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [eanError, setEanError] = useState<string | null>(null);

  const toList = (query: string | null) => {
    const search = query === null ? filters.search : skuListSearch(query);
    void navigate(`${paths.skuList(taskId)}${search}`, { replace: true });
  };

  /** Ошибки, общие для скана и привязки; `true` — ошибка обработана здесь. */
  const handleCommon = (error: unknown, ean: string): boolean => {
    if (hasCollectionCode(error, COLLECTION_ERROR.TASK_NOT_LOCKED_BY_YOU)) {
      void navigate(paths.lockLost(taskId), { replace: true });
      return true;
    }
    if (isNetworkError(error)) {
      setSheetOpen(false);
      setNotice({ kind: "offline", ean });
      return true;
    }
    return false;
  };

  const find = async (ean: string) => {
    setNotice(null);
    setEanError(null);
    if (!online) {
      setNotice({ kind: "offline", ean });
      return;
    }
    try {
      const found = await lookup.scan.mutateAsync(ean);
      haptics.notify(found.result === "not_found" ? "warning" : "success");
      setLinkError(null);
      setResult(found);
      setSheetOpen(true);
    } catch (error) {
      if (handleCommon(error, ean)) return;
      if (hasCollectionCode(error, COLLECTION_ERROR.VALIDATION_FAILED)) {
        setEanError(t("app.scan.ean_invalid"));
      } else {
        setNotice({ kind: "error", text: collectionErrorMessage(error, locale) });
      }
    }
  };

  const openCard = (rowId: string, handoff: ScanHandoff | null) => {
    // Сканер заменяется карточкой: «Назад» из карточки ведёт к списку, а не обратно в сканер.
    void navigate(`${paths.skuCard(taskId, rowId)}${filters.search}`, {
      replace: true,
      state: handoff ? scanHandoffState(handoff) : null,
    });
  };

  const link = async (rowId: string) => {
    if (!result) return;
    setLinkError(null);
    try {
      await lookup.link.mutateAsync({ ean: result.ean, rowId });
      openCard(rowId, { ean: result.ean, analog: null });
    } catch (error) {
      if (!handleCommon(error, result.ean)) setLinkError(collectionErrorMessage(error, locale));
    }
  };

  return {
    online,
    result,
    sheetOpen,
    notice,
    linkError,
    eanError,
    searching: lookup.scan.isPending,
    linking: lookup.link.isPending,
    find: (ean: string) => void find(ean),
    link: (rowId: string) => void link(rowId),
    openCard,
    scanAgain: () => setSheetOpen(false),
    /** Поиск по списку задания: со штрихкодом (без связи) или с прежним фильтром. */
    searchInList: (ean: string | null) => toList(ean),
    close: () => {
      if (key === FIRST_LOCATION_KEY) toList(null);
      else void navigate(-1);
    },
  };
}

export type ScannerFlow = ReturnType<typeof useScannerFlow>;
