import { appIcons } from "@pm/ui";
import { SectionPlaceholder } from "@/widgets/section-placeholder";

export function NotFoundPage() {
  return <SectionPlaceholder titleKey="common.page_not_found" icon={appIcons.searchEmpty} />;
}
