import { zodResolver } from "@hookform/resolvers/zod";
import { Landmark } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { userApi } from "@/api/user";
import { refreshProfile } from "@/features/account/profile-query";
import { notifyError, notifySuccess } from "@/lib/notify";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const schema = z.object({
  ac_holder_name: z.string().trim().min(1, "Enter the account holder's name"),
  bank: z.string().trim().min(1, "Enter the bank's name"),
  ac_no: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6,20}$/, "6 to 20 digits")),
  ifsc_code: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.string().regex(IFSC_PATTERN, "Like SBIN0001234")),
});

const FIELDS = [
  { name: "ac_holder_name", label: "Account holder name", placeholder: "As on the bank account", autoComplete: "name" },
  { name: "bank", label: "Bank", placeholder: "e.g. State Bank of India" },
  { name: "ac_no", label: "Account number", placeholder: "Account number", inputMode: "numeric" },
  { name: "ifsc_code", label: "IFSC code", placeholder: "e.g. SBIN0001234", className: "uppercase" },
];

const valuesOf = (bank) => ({ ac_holder_name: bank?.ac_holder_name ?? "", bank: bank?.bank ?? "", ac_no: bank?.ac_no ?? "", ifsc_code: bank?.ifsc_code ?? "" });

/**
 * Adds (or changes) the bank account withdrawals are paid to, without leaving the withdraw page.
 * `onSaved(bankDetail)` runs after it is saved (the withdraw page then sends the request it held).
 */
export function BankDetailsDialog({ open, onOpenChange, bank, onSaved }) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: valuesOf(bank) });

  useEffect(() => {
    if (open) form.reset(valuesOf(bank));
  }, [open, bank, form]);

  const onSubmit = async (values) => {
    try {
      const res = await userApi.saveBankDetails(values);
      if (!res?.status) return;
      notifySuccess(res.message ?? "Bank details saved.");
      await refreshProfile();
      // onSaved first: it reads what the page held before the window's closing clears it.
      onSaved?.(res.data?.bankDetail);
      onOpenChange(false);
    } catch (error) {
      const body = error?.response?.data;
      const fields = body?.formErrors ?? {};
      for (const [name, message] of Object.entries(fields)) form.setError(name, { message });
      if (!Object.keys(fields).length) notifyError(body?.message ?? "Couldn't save the bank details.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Landmark className="size-5 text-primary" aria-hidden /> {bank ? "Change bank details" : "Add your bank details"}
          </DialogTitle>
          <DialogDescription>Withdrawals are paid to this account. Check the details: a wrong account number can delay your money.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {FIELDS.map(({ name, label, className, ...input }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{label}</FormLabel>
                    <FormControl>
                      <Input {...field} {...input} className={className} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
              Save bank details
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
