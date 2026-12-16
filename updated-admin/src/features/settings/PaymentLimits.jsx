import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { settingsApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

function Form({ settings }) {
  const queryClient = useQueryClient();
  const limits = settings.find((row) => row.type === "amount_setting") ?? {};
  const [form, setForm] = useState({
    min_fund_amount: String(limits.min_fund_amount ?? ""),
    max_fund_amount: String(limits.max_fund_amount ?? ""),
    min_withdrawal_amount: String(limits.min_withdrawal_amount ?? ""),
    max_withdrawal_amount: String(limits.max_withdrawal_amount ?? ""),
  });
  const [bonus, setBonus] = useState(String(settings.find((row) => row.type === "bonus")?.commission ?? 0));
  const [referral, setReferral] = useState(String(settings.find((row) => row.type === "referalAmount")?.commission ?? 0));
  const [busy, setBusy] = useState(null);

  const values = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, Number(value)]));
  const limitError =
    values.min_fund_amount > values.max_fund_amount
      ? "Minimum deposit is above the maximum."
      : values.min_withdrawal_amount > values.max_withdrawal_amount
        ? "Minimum withdrawal is above the maximum."
        : Object.values(values).some((value) => !(value > 0))
          ? "Every limit must be above zero."
          : "";

  const save = async (key, body, message) => {
    setBusy(key);
    try {
      const res = await settingsApi.updatePayment(body);
      if (res.status) {
        notifySuccess(message);
        queryClient.invalidateQueries({ queryKey: ["settings", "payment"] });
      }
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  const field = (key, label) => (
    <Field label={label}>
      <Input type="number" min="1" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Field>
  );

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr]">
      <Panel title="Deposit & withdrawal limits" description="Per request, in ₹.">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("min_fund_amount", "Minimum deposit")}
          {field("max_fund_amount", "Maximum deposit")}
          {field("min_withdrawal_amount", "Minimum withdrawal")}
          {field("max_withdrawal_amount", "Maximum withdrawal")}
        </div>
        {limitError && <p className="mt-3 text-xs text-destructive">{limitError}</p>}
        <Button className="mt-4" disabled={Boolean(limitError)} loading={busy === "limits"} onClick={() => save("limits", values, "Limits saved")}>
          Save limits
        </Button>
      </Panel>
      <Panel title="Rewards" description="Paid into the bonus wallet.">
        <div className="space-y-4">
          <div className="flex items-start gap-2">
            <Field label="Sign-up bonus (₹)" hint="Every new account." className="flex-1">
              <Input type="number" min="0" value={bonus} onChange={(e) => setBonus(e.target.value)} />
            </Field>
            <Button
              variant="outline"
              className="mt-[26px]"
              disabled={!(Number(bonus) >= 0)}
              loading={busy === "bonus"}
              onClick={() => save("bonus", { bonus: Number(bonus) }, "Sign-up bonus saved")}
            >
              Save
            </Button>
          </div>
          <div className="flex items-start gap-2">
            <Field label="Referral reward (₹)" hint="To the referrer when a referred player verifies." className="flex-1">
              <Input type="number" min="0" value={referral} onChange={(e) => setReferral(e.target.value)} />
            </Field>
            <Button
              variant="outline"
              className="mt-[26px]"
              disabled={!(Number(referral) >= 0)}
              loading={busy === "referral"}
              onClick={() => save("referral", { commission: Number(referral) }, "Referral reward saved")}
            >
              Save
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

export function PaymentLimits() {
  const { data } = useQuery({
    queryKey: ["settings", "payment"],
    queryFn: settingsApi.payment,
    select: (res) => res.data ?? [],
  });
  return data ? <Form key={data.map((row) => row.updatedAt).join()} settings={data} /> : null;
}
