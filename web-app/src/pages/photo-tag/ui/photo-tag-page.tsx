import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, ChoiceCheckbox, ChoiceList, Input } from "@pm/ui";
import { paths } from "@/app/routes";
import { discardPhoto, queuePhoto, useObjectUrl, useQueuedPhoto } from "@/entities/photo";
import { matchesQuery, orderByCategory, useTaskRows } from "@/entities/sku";
import { ActionBar } from "@/widgets/action-bar";

/**
 * «Что видно на фото?» (макет PhotoTag, WA-4.04): снятое фото и список SKU маркета с поиском —
 * оператор отмечает все ценники, которые видны на снимке. «Загрузить» ставит фото в отправку.
 */
export function PhotoTagPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { taskId = "", photoId = "" } = useParams();
  const photo = useQueuedPhoto(photoId);
  const preview = useObjectUrl(photo?.blob);
  const rows = useTaskRows(taskId);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<readonly string[] | null>(null);
  const selected = picked ?? photo?.rowIds ?? [];
  const visible = orderByCategory(rows.data?.rows ?? [], rows.data?.categories ?? []).filter(
    (row) => matchesQuery(row, query),
  );

  const toggle = (rowId: string, on: boolean) =>
    setPicked(on ? [...selected, rowId] : selected.filter((id) => id !== rowId));

  const retake = async () => {
    await discardPhoto(photoId);
    void navigate(paths.photoNew(taskId), { replace: true });
  };

  const upload = async () => {
    await queuePhoto(photoId, selected);
    void navigate(paths.photos(taskId), { replace: true });
  };

  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <div className="flex flex-col gap-3 px-4 pt-2 pb-4">
        <h1 className="text-app-title">{t("app.photo.tag_title")}</h1>
        <div className="flex items-end gap-3">
          {preview ? (
            <img
              src={preview}
              alt={t("app.photo.preview")}
              className="size-24 flex-none rounded-card object-cover"
            />
          ) : (
            <div className="size-24 flex-none rounded-card bg-surface-2" />
          )}
          <div className="flex flex-col gap-1">
            <p className="text-body text-text-secondary">{t("app.photo.tag_explain")}</p>
            <Button variant="link" className="self-start" onClick={() => void retake()}>
              {t("app.photo.retake")}
            </Button>
          </div>
        </div>
        <Input
          type="search"
          value={query}
          placeholder={t("app.photo.search")}
          aria-label={t("app.photo.search")}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ChoiceList>
          {visible.map((row) => (
            <ChoiceCheckbox
              key={row.id}
              label={row.sku.name}
              meta={t("app.sku.sap", { code: row.sku.code })}
              checked={selected.includes(row.id)}
              onCheckedChange={(checked) => toggle(row.id, checked === true)}
            />
          ))}
        </ChoiceList>
      </div>
      <ActionBar
        note={
          <span className="text-center text-label text-text-secondary">
            {t("app.photo.selected", { count: selected.length })}
          </span>
        }
        primary={{
          label: t("app.photo.upload", { count: selected.length }),
          disabled: selected.length === 0 || photo === undefined,
          onClick: () => void upload(),
        }}
      />
    </main>
  );
}
