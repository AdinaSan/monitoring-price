import { useTranslation } from "react-i18next";
import { formatPack } from "@/entities/catalog";
import type { Sku } from "@/shared/api";
import { ArchivedTag, MetaParts, TEXT_LINK_CLASS } from "@/shared/ui";

interface SkuIdentityProps {
  sku: Sku;
  /** Открыть карточку товара; `null` — нет прав или товар в архиве. */
  onOpen: (() => void) | null;
}

/** Товар: название открывает карточку, под ним код, бренд, фасовка и источник, у товаров без бренда — что искать. */
export function SkuIdentity({ sku, onOpen }: SkuIdentityProps) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 break-words">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={`${TEXT_LINK_CLASS} cursor-pointer text-left text-body-strong`}
        >
          {sku.name}
        </button>
      ) : (
        <p className="text-body-strong">{sku.name}</p>
      )}
      <p className="text-label text-text-secondary">
        <MetaParts
          parts={[
            sku.code,
            sku.brand,
            sku.pack_qty === null ? null : formatPack(sku, t),
            t(`catalog.source_${sku.source}`),
          ]}
        />
      </p>
      {sku.spec ? (
        <p className="text-label text-text-secondary">
          {t("catalog.spec")}: {sku.spec}
        </p>
      ) : null}
      {sku.archived_at ? <ArchivedTag /> : null}
    </div>
  );
}
