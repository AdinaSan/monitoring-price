import { appIcons, Button, Icon, toast } from "@pm/ui";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { adminApi, describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { saveBlob } from "@/shared/lib/download";

/** «Скачать шаблон»: xlsx-шаблон справочника SKU с именем из ответа сервера. */
export function TemplateButton() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const download = useMutation({
    mutationFn: () => adminApi.downloadSkuImportTemplate(),
    onSuccess: (file) => saveBlob(file.blob, file.fileName),
    onError: (error) =>
      toast.error(describeError(error, locale) || t("xlsx_import.template_failed")),
  });
  return (
    <Button variant="secondary" loading={download.isPending} onClick={() => download.mutate()}>
      <Icon icon={appIcons.download} />
      {t("xlsx_import.template")}
    </Button>
  );
}
