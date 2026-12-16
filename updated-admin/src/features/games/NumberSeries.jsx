import { useState } from "react";

import { gamesApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field, Panel } from "@/shared/page";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

const parseSeries = (text) =>
  text
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0);

// Number markets (off unless the server runs them): their number series.
export function NumberSeries() {
  const [create, setCreate] = useState({ slug: "", series: "" });
  const [update, setUpdate] = useState({ id: "", series: "", active: true });
  const [busy, setBusy] = useState(null);

  const run = async (key, action) => {
    setBusy(key);
    try {
      const res = await action();
      if (res.status) notifySuccess(res.message);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel title="Number market series" description="Only used when the number markets are switched on in the server (ENABLE_NUMBER_MARKETS).">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm font-semibold">New series</p>
          <Field label="Market slug" hint="e.g. gali_number">
            <Input value={create.slug} onChange={(e) => setCreate({ ...create, slug: e.target.value })} />
          </Field>
          <Field label="Numbers" hint="Comma-separated. Empty = 1 to 100.">
            <Input value={create.series} onChange={(e) => setCreate({ ...create, series: e.target.value })} />
          </Field>
          <Button
            variant="outline"
            disabled={!create.slug.trim()}
            loading={busy === "create"}
            onClick={() =>
              run("create", () =>
                gamesApi.createNumberSeries({
                  numberSlug: create.slug.trim(),
                  numberSeries: create.series.trim() ? parseSeries(create.series) : undefined,
                }),
              )
            }
          >
            Create series
          </Button>
        </div>
        <div className="space-y-3">
          <p className="text-sm font-semibold">Update a series</p>
          <Field label="Series id">
            <Input value={update.id} onChange={(e) => setUpdate({ ...update, id: e.target.value })} className="font-mono" />
          </Field>
          <Field label="Numbers" hint="Comma-separated.">
            <Input value={update.series} onChange={(e) => setUpdate({ ...update, series: e.target.value })} />
          </Field>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={update.active} onCheckedChange={(active) => setUpdate({ ...update, active })} /> Active
          </label>
          <Button
            variant="outline"
            disabled={!update.id.trim() || parseSeries(update.series).length === 0}
            loading={busy === "update"}
            onClick={() =>
              run("update", () =>
                gamesApi.updateNumberSeries({
                  numberSlug: update.id.trim(),
                  numberSeries: parseSeries(update.series),
                  is_active: update.active,
                }),
              )
            }
          >
            Update series
          </Button>
        </div>
      </div>
    </Panel>
  );
}
