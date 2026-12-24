import { CompetitorLink } from "@/entities/link";
import type { IndexLabels } from "../model/use-index-labels";

/** Название сети со ссылкой в «Конкуренты»; пока название не загружено — подпись без ссылки. */
export function ChainName({ id, labels }: { id: string | null; labels: IndexLabels }) {
  const name = labels.chain(id);
  return labels.hasChain(id) ? <CompetitorLink name={name} /> : name;
}
