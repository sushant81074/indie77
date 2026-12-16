import { humanize } from "@/lib/format";
import { Badge } from "@/ui/badge";

const variants = {
  success: "success",
  approved: "success",
  completed: "success",
  pending: "default",
  in_progress: "default",
  rejected: "destructive",
  failed: "destructive",
  cancelled: "destructive",
};

export function StatusBadge({ status }) {
  return <Badge variant={variants[String(status).toLowerCase()] ?? "secondary"}>{humanize(status) || "—"}</Badge>;
}
