import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { settingsApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { DataTable } from "@/shared/data-table";
import { Field, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

function LevelRow({ level, onSaved }) {
  const [value, setValue] = useState(String(level.commission));
  const [saving, setSaving] = useState(false);
  const save = async (changes) => {
    setSaving(true);
    try {
      const res = await settingsApi.updateCommissionLevel(level._id, changes);
      if (res.success) {
        notifySuccess(`Level ${level.level} saved`);
        onSaved();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <Input type="number" min="0" step="0.01" className="h-9 w-24" value={value} onChange={(e) => setValue(e.target.value)} />
      <span className="text-sm text-muted-foreground">%</span>
      <Button
        size="sm"
        variant="outline"
        disabled={Number(value) === level.commission || !(Number(value) >= 0)}
        loading={saving}
        onClick={() => save({ commission: Number(value) })}
      >
        Save
      </Button>
      <Switch checked={level.status} onCheckedChange={(status) => save({ status })} aria-label="Level on" className="ml-4" />
    </div>
  );
}

export function CommissionLevels() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({ level: "", commission: "" });
  const [adding, setAdding] = useState(false);
  const { data = [], isFetching } = useQuery({
    queryKey: ["settings", "levels"],
    queryFn: settingsApi.commissionLevels,
    select: (res) => res.data ?? [],
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["settings", "levels"] });
  const nextLevel = data.length ? Math.max(...data.map((row) => row.level)) + 1 : 1;

  const add = async () => {
    setAdding(true);
    try {
      const res = await settingsApi.createCommissionLevel({
        level: Number(draft.level || nextLevel),
        commission: Number(draft.commission),
        status: true,
      });
      if (res.success) {
        notifySuccess(res.message);
        setDraft({ level: "", commission: "" });
        refresh();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setAdding(false);
    }
  };

  return (
    <Panel
      title="Referral commission levels"
      description="Level 1 is the player's direct referrer, level 2 their referrer, and so on. Used for bet commission (in games that have it on) and the first-deposit commission. Only levels switched on pay."
    >
      <DataTable
        loading={isFetching}
        rows={data}
        empty="No levels yet: add level 1 below"
        columns={[
          {
            key: "level",
            header: "Level",
            className: "font-semibold",
            cell: (row) => row.level,
          },
          {
            key: "commission",
            header: "Commission · on",
            cell: (row) => <LevelRow key={`${row._id}-${row.updatedAt}`} level={row} onSaved={refresh} />,
          },
        ]}
      />
      <div className="mt-4 flex flex-wrap items-end gap-2 border-t pt-4">
        <Field label="Level" className="w-28">
          <Input type="number" min="1" placeholder={String(nextLevel)} value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value })} />
        </Field>
        <Field label="Commission %" className="w-36">
          <Input type="number" min="0" step="0.01" value={draft.commission} onChange={(e) => setDraft({ ...draft, commission: e.target.value })} />
        </Field>
        <Button variant="outline" onClick={add} disabled={!(Number(draft.commission) >= 0) || draft.commission === ""} loading={adding}>
          <Plus /> Add level
        </Button>
      </div>
    </Panel>
  );
}
