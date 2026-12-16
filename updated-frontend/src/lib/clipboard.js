import { notifyError, notifySuccess } from "@/lib/notify";

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    notifySuccess("Copied to clipboard!");
  } catch {
    notifyError("Could not copy to clipboard");
  }
};
