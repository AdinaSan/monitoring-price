import { BasketLink } from "@/entities/link";

export interface ExportSubjectProps {
  /** Сбор: «KVI · 30 ноя – 2 дек»; пусто — сбор не найден. */
  collection: string;
  basket: { id: string; name: string } | null;
  /** Что было выбрано при выгрузке. */
  params: string;
}

/** Что выгружено: сбор — ссылка на его корзину, под ним выбранные параметры. */
export function ExportSubject({ collection, basket, params }: ExportSubjectProps) {
  return (
    <div className="min-w-0 break-words">
      {collection === "" ? null : (
        <p className="text-body-strong">
          {basket ? <BasketLink basketId={basket.id}>{collection}</BasketLink> : collection}
        </p>
      )}
      <p className="text-label text-text-secondary">{params}</p>
    </div>
  );
}
