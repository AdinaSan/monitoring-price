import { CountBadge } from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { RowGroups } from "@/entities/review";
import type { ReviewRow } from "@/shared/api";
import { CompactRows } from "./CompactRows";
import type { OpenRowPhotos } from "./RowPhotos";
import { RemarkCard } from "./RemarkCard";

export interface ReviewSectionsProps {
  groups: RowGroups<ReviewRow>;
  editable: boolean;
  selectedId: string | null;
  onOpen: (rowId: string) => void;
  onReturn: (row: ReviewRow) => void;
  onPhotos: OpenRowPhotos;
}

function SectionTitle({ children, count }: { children: ReactNode; count: number }) {
  return (
    <h3 className="flex items-center gap-2 text-item font-bold">
      {children}
      <CountBadge>{count}</CountBadge>
    </h3>
  );
}

/**
 * Строки маркета по тому, что с ними делать (макет «Проверка»): сначала замечания системы карточками,
 * потом строки у оператора (на доработке, не отмеченные), в конце — строки без замечаний.
 */
export function ReviewSections({
  groups,
  editable,
  selectedId,
  onOpen,
  onReturn,
  onPhotos,
}: ReviewSectionsProps) {
  const { t } = useTranslation();
  const lists = [
    {
      id: "rework",
      rows: groups.rework,
      title: t("review_screen.section_rework"),
      text: t("review_screen.section_rework_text"),
    },
    {
      id: "not_marked",
      rows: groups.notMarked,
      title: t("review_screen.section_not_marked"),
      text: t("review_screen.section_not_marked_text"),
    },
    { id: "clean", rows: groups.clean, title: t("review_screen.section_clean"), text: null },
  ];
  return (
    <div className="flex flex-col gap-5">
      {groups.attention.length > 0 ? (
        <section aria-label={t("review_screen.section_attention")} className="flex flex-col gap-3">
          <SectionTitle count={groups.attention.length}>
            {t("review_screen.section_attention")}
          </SectionTitle>
          {groups.attention.map((row) => (
            <RemarkCard
              key={row.id}
              row={row}
              editable={editable}
              onReturn={onReturn}
              onOpen={onOpen}
              onPhotos={onPhotos}
            />
          ))}
        </section>
      ) : null}
      {lists.map((list) =>
        list.rows.length === 0 ? null : (
          <section
            key={list.id}
            aria-label={list.title}
            className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-4"
          >
            <SectionTitle count={list.rows.length}>{list.title}</SectionTitle>
            {list.text ? <p className="text-body text-text-secondary">{list.text}</p> : null}
            <CompactRows
              rows={list.rows}
              selectedId={selectedId}
              onOpen={onOpen}
              onPhotos={onPhotos}
            />
          </section>
        ),
      )}
    </div>
  );
}
