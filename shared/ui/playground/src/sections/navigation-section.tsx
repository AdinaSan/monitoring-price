import { useState } from "react";
import {
  Calendar,
  Segment,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  Button,
} from "../../../src";
import { useLocale } from "../locale-context";
import { Section } from "../section";

type Filter = "all" | "unchecked" | "attention" | "rework";

export function NavigationSection() {
  const { t, locale } = useLocale();
  const [filter, setFilter] = useState<Filter>("all");
  const [day, setDay] = useState<Date | undefined>(new Date());

  return (
    <Section id="navigation" title={t.navigation}>
      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">{t.dashboard}</TabsTrigger>
          <TabsTrigger value="review">{t.review}</TabsTrigger>
          <TabsTrigger value="photos">{t.photos}</TabsTrigger>
          <TabsTrigger value="export">{t.exportTab}</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="text-body text-text-secondary">
          {t.dashboard}
        </TabsContent>
        <TabsContent value="review" className="text-body text-text-secondary">
          {t.review}
        </TabsContent>
        <TabsContent value="photos" className="text-body text-text-secondary">
          {t.photos}
        </TabsContent>
        <TabsContent value="export" className="text-body text-text-secondary">
          {t.exportTab}
        </TabsContent>
      </Tabs>
      <Segment
        aria-label={t.statuses}
        layout="grid"
        value={filter}
        onValueChange={setFilter}
        options={[
          { value: "all", label: t.all, count: 100 },
          { value: "unchecked", label: t.notMarked, count: 62 },
          { value: "attention", label: t.attention, count: 3 },
          { value: "rework", label: t.rework, count: 1 },
        ]}
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="link">{t.exportXlsx}</Button>
        </TooltipTrigger>
        <TooltipContent>{t.exportXlsx}</TooltipContent>
      </Tooltip>
      <div className="max-w-modal">
        <Calendar mode="single" locale={locale} selected={day} onSelect={setDay} />
      </div>
    </Section>
  );
}
