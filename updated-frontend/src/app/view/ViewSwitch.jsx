import { Monitor, Smartphone } from "lucide-react";

import { inPhoneView, switchView, useCanSwitchView } from "@/app/view/phone-view";
import { settleBeforeLeaving } from "@/features/games/shared/exit-guard";
import { cn } from "@/lib/utils";

/** Phone view / full screen: shows the view it switches to (nothing on phones and in the app). */
export function ViewSwitch({ className, iconClass = "size-[18px]", label = true, labelClass }) {
  const can = useCanSwitchView();
  if (!can) return null;
  const next = inPhoneView ? "full" : "phone";
  const text = inPhoneView ? "Full screen" : "Phone view";
  const Icon = inPhoneView ? Monitor : Smartphone;
  return (
    <button type="button" onClick={() => switchView(next, settleBeforeLeaving)} aria-label={text} title={text} className={cn("flex shrink-0 items-center gap-2", className)}>
      <Icon className={iconClass} />
      {label && <span className={labelClass}>{text}</span>}
    </button>
  );
}
