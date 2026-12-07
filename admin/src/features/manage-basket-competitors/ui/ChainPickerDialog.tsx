import { Button, ResponsiveDialog, StatusTag, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChains } from "@/entities/location";
import { describeError, type Chain } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { QueryErrorState, RowsSkeleton, SearchField } from "@/shared/ui";

const PICKER_PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 250;

interface ChainPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Сети, которые уже выбраны и в списке не показываются. */
  excludeIds: readonly string[];
  onPick: (chain: Chain) => Promise<void>;
}

/** Поиск сети или базара с выбором одним нажатием: окно на десктопе, шторка на телефоне. */
export function ChainPickerDialog({
  open,
  onOpenChange,
  title,
  excludeIds,
  onPick,
}: ChainPickerDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const debounced = useDebouncedValue(q.trim(), SEARCH_DEBOUNCE_MS);
  const chains = useChains({
    status: "active",
    page_size: PICKER_PAGE_SIZE,
    ...(debounced === "" ? {} : { q: debounced }),
  });
  const items = (chains.data?.items ?? []).filter((chain) => !excludeIds.includes(chain.id));

  const pick = async (chain: Chain) => {
    setBusyId(chain.id);
    try {
      await onPick(chain);
      onOpenChange(false);
    } catch (error) {
      toast.error(describeError(error, locale));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      closeLabel={t("header.close")}
    >
      <div className="flex flex-col gap-3">
        <SearchField
          value={q}
          onChange={setQ}
          label={t("baskets.competitor_search")}
          placeholder={t("baskets.competitor_search")}
        />
        {chains.isPending ? <RowsSkeleton rows={3} /> : null}
        {chains.error ? (
          <QueryErrorState error={chains.error} onRetry={() => void chains.refetch()} />
        ) : null}
        {chains.data && items.length === 0 ? (
          <p className="text-body text-text-secondary">{t("baskets.competitor_none")}</p>
        ) : null}
        <ul className="flex flex-col divide-y divide-border">
          {items.map((chain) => (
            <li key={chain.id}>
              <Button
                variant="ghost"
                className="min-h-tap w-full justify-between"
                loading={busyId === chain.id}
                disabled={busyId !== null}
                onClick={() => void pick(chain)}
              >
                <span className="text-left">{chain.name}</span>
                <StatusTag status={chain.kind === "bazaar" ? "promo" : "variant"} icon={false}>
                  {t(`locations.kind_${chain.kind}`)}
                </StatusTag>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </ResponsiveDialog>
  );
}
