import { PrivacySettings } from "@/components/dashboard/account-settings";
import { PageHeader } from "@/components/dashboard/ui";

export default function SettingsPage() {
  return <div className="dash-page dash-settings-page"><PageHeader title="Settings" description="Manage account data requests." /><PrivacySettings /></div>;
}
