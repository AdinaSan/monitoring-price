import { GroupList, GroupListItem } from "@pm/ui";

export interface ScanDetail {
  label: string;
  value: string;
}

/** Подписи и значения результата скана (макет ScanResult: «SKU в корзине», «Штрихкод»). */
export function ScanDetails({ items }: { items: readonly ScanDetail[] }) {
  return (
    <GroupList>
      {items.map((item) => (
        <GroupListItem
          key={item.label}
          title={
            <>
              <span className="block text-label text-text-secondary">{item.label}</span>
              <span className="tnum">{item.value}</span>
            </>
          }
        />
      ))}
    </GroupList>
  );
}
