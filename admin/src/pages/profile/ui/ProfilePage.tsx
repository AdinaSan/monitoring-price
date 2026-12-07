import { SessionsSection } from "@/features/manage-sessions";
import { AccountInfo } from "./AccountInfo";
import { EmailNotifications } from "./EmailNotifications";
import { InterfaceLanguage } from "./InterfaceLanguage";
import { ProfileHero } from "./ProfileHero";

/** Мой профиль (MyProfile): учётная запись, язык интерфейса, письма на почту и активные сеансы. */
export function ProfilePage() {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <ProfileHero />
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <AccountInfo />
          <InterfaceLanguage />
        </div>
        <div className="flex flex-col gap-8">
          <EmailNotifications />
          <SessionsSection />
        </div>
      </div>
    </div>
  );
}
