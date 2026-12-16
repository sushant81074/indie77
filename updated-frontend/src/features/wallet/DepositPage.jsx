import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Copy, ImageUp, Landmark, X } from "lucide-react";
import { z } from "zod";

import { userApi } from "@/api/user";
import { assetUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { BalanceCard } from "@/features/wallet/BalanceCard";
import { copyText } from "@/lib/clipboard";
import { notifySuccess } from "@/lib/notify";
import { queryClient } from "@/lib/query-client";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";
import { LogoMark } from "@/ui/logo-mark";

const NOT_AVAILABLE = "Not Available";

// Deposit is an admin-verified request: the player pays to one of the
// configured accounts, then submits the amount, UTR and a payment proof.
const methods = [
  { id: "upi", name: "Upi" },
  { id: "bank", name: "Bank Transfer" },
  { id: "usdt-trc20", name: "Usdt Trc20" },
  { id: "usdt-bep20", name: "Usdt BEP20" },
];

const schema = z.object({
  amount: z.string().trim().min(1, "Please enter amount"),
  utr_no: z.string().trim().min(1, "Please enter utr no."),
  image: z.instanceof(File, { message: "Upload one payment proof!" }),
});

function CopyRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border bg-background/50 px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-sm font-medium">{value}</p>
      </div>
      <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => copyText(value)} aria-label={`Copy ${label}`}>
        <Copy />
      </Button>
    </div>
  );
}

function QrImage({ src }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex size-40 items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground">
        No QR available
      </div>
    );
  }
  return (
    <a href={assetUrl(src)} target="_blank" rel="noreferrer">
      <img
        src={assetUrl(src)}
        crossOrigin="anonymous"
        alt="Payment QR code"
        onError={() => setFailed(true)}
        className="size-40 rounded-xl border bg-white object-contain p-2"
      />
    </a>
  );
}

function MethodDetails({ method, details }) {
  if (method === "upi") {
    return (
      <div className="space-y-4">
        <CopyRow label="Upi Id" value={details?.upi_id ?? NOT_AVAILABLE} />
        <QrImage src={details?.qr_image} />
      </div>
    );
  }
  if (method === "bank") {
    return (
      <dl className="grid gap-3 sm:grid-cols-2">
        {[
          ["Bank Name", details?.bank],
          ["Ifsc Code", details?.ifsc_code],
          ["Account no", details?.ac_no],
          ["Acc. Holder Name", details?.ac_holder_name],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border bg-background/50 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium capitalize">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const address = method === "usdt-trc20" ? details?.usdt_trc_address : details?.usdt_bep_address;
  return (
    <div className="space-y-4">
      <CopyRow
        label={method === "usdt-trc20" ? "Usdt Trc Address" : "Usdt Bep Address"}
        value={address?.walletAddress ?? NOT_AVAILABLE}
      />
      <QrImage src={address?.image_path} />
    </div>
  );
}

function ProofPicker({ value, onChange, invalid }) {
  const preview = value ? URL.createObjectURL(value) : null;
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-xl border border-dashed bg-background/40 p-4",
        invalid && "border-destructive/70"
      )}
    >
      {preview ? (
        <img src={preview} alt="" className="size-14 rounded-lg object-cover" onLoad={() => URL.revokeObjectURL(preview)} />
      ) : (
        <span className="flex size-14 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
          <ImageUp className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{value ? value.name : "Upload payment proof"}</p>
        <p className="text-xs text-muted-foreground">.jpg, .jpeg or .png</p>
      </div>
      {value ? (
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => onChange(undefined)} aria-label="Remove file">
          <X />
        </Button>
      ) : (
        <Button type="button" variant="secondary" size="sm" asChild>
          <label className="cursor-pointer">
            Click to Upload
            <input
              type="file"
              accept=".jpg, .jpeg, .png"
              hidden
              onChange={(event) => {
                onChange(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        </Button>
      )}
    </div>
  );
}

export default function DepositPage() {
  const [method, setMethod] = useState("upi");
  const { data: settings } = useQuery({ queryKey: ["wallet", "settings"], queryFn: userApi.getSettings });
  const details = settings?.status ? settings.data?.bank_detail : null;

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { amount: "", utr_no: "", image: undefined } });

  const onSubmit = async ({ amount, utr_no, image }) => {
    const formData = new FormData();
    formData.append("amount", amount);
    formData.append("utr_no", utr_no);
    formData.append("image", image);
    try {
      const res = await userApi.addFundRequest(formData);
      if (res.status) {
        notifySuccess(res.message);
        form.reset();
        queryClient.invalidateQueries({ queryKey: ["wallet", "fund-requests"] });
        refreshProfile();
      }
    } catch {
      // Surfaced by the API client.
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <section className="surface-panel space-y-6 p-6">
        <div>
          <h2 className="text-lg font-semibold">1. Pay to an account</h2>
          <p className="text-sm text-muted-foreground">Choose a method and send your deposit to the details below.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {methods.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMethod(id)}
              className={cn(
                "flex flex-col items-center gap-2.5 rounded-xl border p-4 text-xs font-semibold transition-all",
                method === id ? "border-primary bg-primary/10 text-foreground shadow-glow" : "bg-background/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              {id === "bank" ? (
                <span className="flex h-8 items-center">
                  <Landmark className="size-6" />
                </span>
              ) : (
                <LogoMark size="sm" tone="dark" className="exch:text-sm" />
              )}
              {name}
            </button>
          ))}
        </div>
        {details ? <MethodDetails method={method} details={details} /> : <EmptyState title="No Detail Found" />}
      </section>

      <div className="space-y-6">
        <BalanceCard />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 p-6" noValidate>
            <div>
              <h2 className="text-lg font-semibold">2. Submit your request</h2>
              <p className="text-sm text-muted-foreground">Your balance updates once the payment is verified.</p>
            </div>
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
            <FormField
              control={form.control}
              name="utr_no"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Utr No</FormLabel>
                  <FormControl>
                    <Input {...field} type="number" inputMode="numeric" placeholder="Enter Utr No" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="image"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>Payment Proof</FormLabel>
                  <ProofPicker value={field.value} onChange={field.onChange} invalid={Boolean(fieldState.error)} />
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
    </div>
  );
}
