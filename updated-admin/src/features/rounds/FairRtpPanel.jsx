import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { fairRtpApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

// Admin page ids that differ from the server's game keys.
const SERVER_KEY = { "5d": "five-d" };

/**
 * The game's return to player. Every result is drawn fairly and each bet
 * pays rtp / its chance, so this is exactly what players get back on average.
 */
export function FairRtpPanel({ gameId }) {
  const key = SERVER_KEY[gameId] ?? gameId;
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["fair-rtp", key],
    queryFn: () => fairRtpApi.get(key),
    select: (res) => res?.data,
  });
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const value = draft ?? (data ? String(Math.round(data.rtp * 1000) / 10) : "");
  const number = Number(value);
  const error = value && !(number >= 50 && number <= 99) ? "RTP must be between 50% and 99%." : "";

  const save = async () => {
    setSaving(true);
    try {
      await fairRtpApi.update(key, number / 100);
      notifySuccess("RTP updated; the odds shown to players now match it.");
      setDraft(null);
      await queryClient.invalidateQueries({ queryKey: ["fair-rtp", key] });
      await queryClient.invalidateQueries({ queryKey: ["options"] });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title="Return to player"
      description="Results are drawn fairly and every bet pays this share of the stake over its chance of winning."
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid w-full max-w-[220px] gap-1.5 text-sm">
          <span className="font-medium">RTP (%)</span>
          <Input type="number" step="0.1" min="50" max="99" value={value} onChange={(e) => setDraft(e.target.value)} />
        </label>
        <Button onClick={save} loading={saving} disabled={!data || Boolean(error) || draft === null}>
          Save RTP
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </Panel>
  );
}
