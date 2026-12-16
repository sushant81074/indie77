import { PageHeader } from "@/shared/page";

import { BonusRules } from "./BonusRules";
import { CommissionLevels } from "./CommissionLevels";
import { CommissionSettings } from "./CommissionSettings";
import { PaymentLimits } from "./PaymentLimits";

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Payments & commission"
        description="Deposit and withdrawal limits, sign-up and referral rewards, referral commission and deposit bonuses."
      />
      <div className="space-y-6">
        <PaymentLimits />
        <CommissionLevels />
        <BonusRules />
        <CommissionSettings />
      </div>
    </>
  );
}
