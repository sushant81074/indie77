import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Landmark } from "lucide-react";
import { z } from "zod";

import { userApi } from "@/api/user";
import { refreshProfile, useProfile } from "@/features/account/profile-query";
import { BalanceCard } from "@/features/wallet/BalanceCard";
import { BankDetailsDialog } from "@/features/wallet/BankDetailsDialog";
import { WithdrawalHistoryTable } from "@/features/wallet/WalletHistoryTables";
import { notifySuccess } from "@/lib/notify";
import { queryClient } from "@/lib/query-client";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";

const schema = z.object({ amount: z.string().trim().min(1, "Please enter amount") });

// "•••• 9012": enough of the account to recognise it.
const masked = (number) => (number ? `•••• ${String(number).slice(-4)}` : "");

export default function WithdrawPage() {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { amount: "" } });
  const { data: profile, isLoading } = useProfile();
  const bank = profile?.bankDetail ?? null;
  // The bank window, and the amount it holds back until the account is saved.
  const [bankOpen, setBankOpen] = useState(false);
  const [held, setHeld] = useState(null);

  const send = async (amount) => {
    try {
      const res = await userApi.addWithdrawRequest({ amount });
      if (res.status) {
        form.reset();
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["wallet", "withdraw-requests"] });
        refreshProfile();
      }
    } catch (error) {
      // No bank account on the server's side (saved elsewhere, or removed): ask for it here.
      if (error?.response?.data?.code === "BANK_DETAILS_REQUIRED") {
        setHeld(amount);
        setBankOpen(true);
      }
      // Anything else is surfaced by the API client.
    }
  };

  const onSubmit = async ({ amount }) => {
    if (!bank) {
      setHeld(amount);
      setBankOpen(true);
      return;
    }
    await send(amount);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <BalanceCard />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 p-6" noValidate>
            <div>
              <h2 className="text-lg font-semibold">Add Withdrawal Request</h2>
              <p className="text-sm text-muted-foreground">Paid out to your bank account.</p>
            </div>
            {!isLoading && (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card/60 p-3 text-sm">
                <Landmark className="size-5 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  {bank ? (
                    <>
                      <p className="truncate font-medium">
                        {bank.bank} {masked(bank.ac_no)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {bank.ac_holder_name} · {bank.ifsc_code}
                      </p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">No bank account yet: add one to withdraw.</p>
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setBankOpen(true)}>
                  {bank ? "Change" : "Add bank"}
                </Button>
              </div>
            )}
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <Input {...field} type="number" inputMode="decimal" placeholder="Enter Amount" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
              Add
            </Button>
          </form>
        </Form>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent withdrawal requests</h2>
        <div className="surface-panel p-2">
          <WithdrawalHistoryTable />
        </div>
      </section>
      <BankDetailsDialog
        open={bankOpen}
        onOpenChange={(open) => {
          setBankOpen(open);
          // Closed without saving: the held request is dropped.
          if (!open) setHeld(null);
        }}
        bank={bank}
        onSaved={() => {
          // The request that was waiting for the account goes now.
          const amount = held;
          setHeld(null);
          if (amount) send(amount);
        }}
      />
    </div>
  );
}
