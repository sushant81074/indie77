import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Landmark, LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

import { userApi } from "@/api/user";
import { assetUrl } from "@/config/env";
import { refreshProfile, useProfile } from "@/features/account/profile-query";
import { signOut } from "@/features/auth/session";
import { notifySuccess } from "@/lib/notify";
import { Avatar, AvatarFallback, AvatarImage } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/ui/form";
import { Input } from "@/ui/input";
import { LoadingOverlay } from "@/ui/spinner-overlay";

const AADHAR_PATTERN = /^\d{12}$/;
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const schema = z.object({
  name: z.string().trim().min(1, "Please enter name"),
  mobile: z.string().optional(),
  aadhar_no: z.string().min(1, "Please enter aadhar no.").regex(AADHAR_PATTERN, "Enter valid aadhar"),
  bank: z.string().min(1, "Please enter bank name"),
  ifsc_code: z.string().min(1, "Please enter ifsc code").regex(IFSC_PATTERN, "Enter valid ifsc"),
  ac_no: z.string().min(1, "Please enter account number"),
  ac_holder_name: z.string().min(1, "Please enter acc holder name"),
});

const toFormValues = (profile) => ({
  name: profile?.user?.name ?? "",
  mobile: profile?.user?.mobile ?? "",
  aadhar_no: profile?.user?.aadhar_no ?? "",
  bank: profile?.bankDetail?.bank ?? "",
  ifsc_code: profile?.bankDetail?.ifsc_code ?? "",
  ac_no: profile?.bankDetail?.ac_no ?? "",
  ac_holder_name: profile?.bankDetail?.ac_holder_name ?? "",
});

const toFormData = (entries) => {
  const formData = new FormData();
  Object.entries(entries).forEach(([key, value]) => formData.append(key, value));
  return formData;
};

const fields = {
  personal: [
    { name: "name", label: "Name", placeholder: "Enter Name" },
    { name: "mobile", label: "Mobile", placeholder: "Enter Mobile", disabled: true },
    { name: "aadhar_no", label: "Aadhar No.", placeholder: "Enter Aadhar Number", inputMode: "numeric" },
  ],
  bank: [
    { name: "bank", label: "Bank", placeholder: "Enter Bank" },
    { name: "ifsc_code", label: "IFSC Code", placeholder: "Enter Ifsc Code" },
    { name: "ac_no", label: "Account number", placeholder: "Enter Account Number", inputMode: "numeric" },
    { name: "ac_holder_name", label: "Account holder name", placeholder: "Enter Account Holder Name" },
  ],
};

function FieldGrid({ control, items }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map(({ name, label, ...inputProps }) => (
        <FormField
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <Input {...field} {...inputProps} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
    </div>
  );
}

export default function EditProfilePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const { data: profile } = useProfile();
  const form = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(profile) });

  useEffect(() => {
    if (profile) form.reset(toFormValues(profile));
  }, [profile, form]);

  const onSubmit = async (values) => {
    try {
      const res = await userApi.updateProfile(toFormData(values));
      if (res.status) {
        notifySuccess(res.message);
        refreshProfile();
      }
    } catch {
      // Surfaced by the API client.
    }
  };

  // Uploading a picture re-submits the current details alongside it.
  const handleImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const values = form.getValues();
    setUploading(true);
    try {
      const res = await userApi.updateProfile(
        toFormData({
          image: file,
          name: values.name,
          aadhar_no: values.aadhar_no ?? " ",
          ac_holder_name: values.ac_holder_name ?? " ",
          ac_no: values.ac_no ?? " ",
          bank: values.bank ?? " ",
          ifsc_code: values.ifsc_code ?? " ",
        })
      );
      if (res.status) {
        notifySuccess(res.message);
        refreshProfile();
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="surface-panel h-fit p-6">
        <LoadingOverlay loading={uploading} className="flex flex-col items-center gap-4 text-center">
          <div className="relative">
            <Avatar className="size-28 ring-4 ring-primary/30">
              <AvatarImage src={assetUrl(profile?.user?.image)} alt="" />
              <AvatarFallback className="text-3xl">{profile?.user?.name?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
            </Avatar>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Change profile picture"
              className="absolute bottom-1 right-1 flex size-9 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105"
            >
              <Camera className="size-4" />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleImageChange} />
          </div>
          <div>
            <p className="text-lg font-semibold">{profile?.user?.name ?? "—"}</p>
            <p className="text-sm text-muted-foreground">{profile?.user?.mobile}</p>
          </div>
        </LoadingOverlay>
        <Button variant="outline" className="mt-6 w-full hover:border-destructive/50 hover:text-destructive" onClick={handleLogout}>
          <LogOut /> Logout
        </Button>
      </aside>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-8 p-6 md:p-8" noValidate>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <UserRound className="size-4 text-primary" /> Personal details
            </h3>
            <FieldGrid control={form.control} items={fields.personal} />
          </section>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <Landmark className="size-4 text-primary" /> Bank details
            </h3>
            <FieldGrid control={form.control} items={fields.bank} />
          </section>
          <div className="flex justify-end">
            <Button type="submit" size="lg" className="min-w-40" loading={form.formState.isSubmitting}>
              Save
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
