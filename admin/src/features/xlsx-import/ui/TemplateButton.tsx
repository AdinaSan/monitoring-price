import { appIcons, Button, Icon, toast } from "@pm/ui";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { saveBlob } from "@/shared/lib/download";
import { downloadTemplate } from "../api/template-download";
import type { ImportType } from "../model/template-columns";

/** «Скачать шаблон»: xlsx-шаблон загрузки нужного вида с именем файла из ответа сервера. */
export function TemplateButton({ type }: { type: ImportType }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const download = useMutation({
    mutationFn: () => downloadTemplate(type),
    onSuccess: (file) => saveBlob(file.blob, file.fileName),
    onError: (error) =>
      toast.error(describeError(error, locale) || t("xlsx_import.template_failed")),
  });
  return (
    <Button
      variant="secondary"
      className="self-start"
      loading={download.isPending}
      onClick={() => download.mutate()}
    >
      <Icon icon={appIcons.download} />
      {t("xlsx_import.template")}
    </Button>
  );
}
