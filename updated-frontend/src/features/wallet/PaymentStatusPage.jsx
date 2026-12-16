import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import failedImage from "@assets/common/status-failed.png";
import pendingImage from "@assets/common/status-pending.png";
import successImage from "@assets/common/status-success.png";
import { userApi } from "@/api/user";
import { refreshProfile } from "@/features/account/profile-query";

const POLL_EVERY_MS = 5000;
const MAX_POLLS = 6;

const states = {
  pending: { image: pendingImage, message: "Your payment is in pending state" },
  success: { image: successImage, message: "Your payment is success" },
  failed: { image: failedImage, message: "Your payment is failed" },
};

// Landing page after an online payment: polls the transaction status
// (up to 6 times, every 5 seconds) until it is no longer pending.
export default function PaymentStatusPage() {
  const [searchParams] = useSearchParams();
  const transactionId = searchParams.getAll("tr")[0];
  const [status, setStatus] = useState("pending");
  const [checking, setChecking] = useState(false);
  const polls = useRef(0);

  useEffect(() => {
    if (!transactionId) return undefined;
    polls.current = 0;
    const timer = setInterval(async () => {
      polls.current += 1;
      if (polls.current >= MAX_POLLS) clearInterval(timer);
      setChecking(true);
      try {
        const res = await userApi.getPaymentStatus({ transaction_id: transactionId });
        const next = res?.data?.status;
        if (res.status && states[next]) {
          setStatus(next);
          if (next === "success") {
            clearInterval(timer);
            refreshProfile();
          }
        }
      } catch {
        // Surfaced by the API client.
      } finally {
        setChecking(false);
      }
    }, POLL_EVERY_MS);
    return () => clearInterval(timer);
  }, [transactionId]);

  const { image, message } = states[status];

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="surface-panel flex w-full max-w-md flex-col items-center gap-5 p-10 text-center">
        <img src={image} alt="" className="size-32 object-contain" />
        <p className="text-lg font-semibold">{message}</p>
        {transactionId && <p className="font-mono text-xs text-muted-foreground">Transaction {transactionId}</p>}
        {checking && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spinner" /> Checking status…
          </p>
        )}
      </div>
    </div>
  );
}
