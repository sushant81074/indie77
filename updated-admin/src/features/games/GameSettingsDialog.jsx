import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { gamesApi } from "@/api/admin";
import { notifySuccess } from "@/lib/notify";
import { Field } from "@/shared/page";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";
import { Textarea } from "@/ui/textarea";

// Settings the games read, with friendly labels; the optional last entry
// limits a field to the games that use it (it still shows if already set).
// Anything else stays in "Other settings" (raw JSON) so nothing is lost on save.
const NUMBER_FIELDS = [
  ["room_timimer", "Round length (seconds)", "How long each round lasts."],
  ["bet_close_timer", "Bets close after (seconds)", "Must be shorter than the round."],
  ["display_result_timer", "Result shown after (seconds)", "", (slug) => ["car_roulette", "zoo_roulette", "andar_bahar"].includes(slug)],
  ["min_betting_amount", "Minimum bet (₹)", ""],
  ["platform_charges", "Platform fee", "Taken from each stake (Win Go: from winnings)."],
  ["referral_bet_commission_level", "Commission levels", "Referral levels paid commission on bets."],
  ["winning_multiply", "Payout multiplier", "", (slug) => slug.endsWith("_number")],
];
const KNOWN = new Set([...NUMBER_FIELDS.map(([key]) => key), "platform_charges_type", "multibet_status", "referral_bet_commission_status"]);
export const CREATABLE_SLUGS = ["color_game", "dragon_tiger", "andar_bahar", "car_roulette", "rummy", "poker", "teenpatti"];

const splitSetting = (setting = {}) => {
  const known = {};
  const other = {};
  for (const [key, value] of Object.entries(setting)) (KNOWN.has(key) ? known : other)[key] = value;
  return {
    known,
    other: Object.keys(other).length ? JSON.stringify(other, null, 2) : "",
  };
};

/** Edit (or, with `game` = { create: true }, create) one game's settings. */
export function GameSettingsDialog({ game, onClose }) {
  const queryClient = useQueryClient();
  const creating = Boolean(game.create);
  const initial = splitSetting(game.setting);
  const [name, setName] = useState(game.game_name ?? "");
  const [slug, setSlug] = useState(game.game_slug ?? CREATABLE_SLUGS[0]);
  const [type, setType] = useState(game.game_type ?? "");
  const [active, setActive] = useState(game.game_status ?? true);
  const [setting, setSetting] = useState(initial.known);
  const [other, setOther] = useState(initial.other);
  const [saving, setSaving] = useState(false);

  let otherParsed = {};
  let otherError = "";
  try {
    otherParsed = other.trim() ? JSON.parse(other) : {};
  } catch {
    otherError = "Other settings must be valid JSON.";
  }
  const round = Number(setting.room_timimer);
  const close = Number(setting.bet_close_timer);
  const error = !name.trim()
    ? "Give the game a name."
    : setting.room_timimer != null && setting.bet_close_timer != null && close >= round
      ? "Bets must close before the round ends."
      : otherError;

  const setNumber = (key) => (event) => {
    const value = event.target.value;
    setSetting((current) => {
      const next = { ...current };
      if (value === "") delete next[key];
      else next[key] = Number(value);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    const body = {
      name: name.trim(),
      status: active ? 1 : 0,
      setting: { ...otherParsed, ...setting },
    };
    try {
      const res = creating
        ? await gamesApi.create({
            ...body,
            slug,
            game_type: type.trim() || undefined,
          })
        : await gamesApi.update(game._id, body);
      if (res.status) {
        notifySuccess(creating ? "Game added" : "Game saved");
        queryClient.invalidateQueries({ queryKey: ["games"] });
        onClose();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle>{creating ? "Add a game or room type" : `${game.game_name}${game.game_type ? ` · ${game.game_type}` : ""}`}</DialogTitle>
          <DialogDescription>Changes apply to the next round that opens.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {creating && (
            <>
              <Field label="Game">
                <Select value={slug} onValueChange={setSlug}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CREATABLE_SLUGS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Room type" hint="Win Go room types, e.g. wingo10min. Leave empty for single-room games.">
                <Input value={type} onChange={(e) => setType(e.target.value)} />
              </Field>
            </>
          )}
          <label className="flex items-center gap-3 self-end pb-2 text-sm">
            <Switch checked={active} onCheckedChange={setActive} /> {active ? "Enabled" : "Disabled"}
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {NUMBER_FIELDS.filter(([key, , , usedBy]) => !usedBy || usedBy(slug) || setting[key] != null).map(([key, label, hint]) => (
            <Field key={key} label={label} hint={hint || undefined}>
              <Input type="number" min="0" step="any" value={setting[key] ?? ""} onChange={setNumber(key)} placeholder="Default" />
            </Field>
          ))}
          <Field label="Platform fee type">
            <Select value={setting.platform_charges_type ?? "%"} onValueChange={(value) => setSetting({ ...setting, platform_charges_type: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="%">Percent of the stake</SelectItem>
                <SelectItem value="flat">Flat ₹ per bet</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={Boolean(setting.multibet_status)} onCheckedChange={(value) => setSetting({ ...setting, multibet_status: value })} />
            Several bets per round
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Switch
              checked={Boolean(setting.referral_bet_commission_status)}
              onCheckedChange={(value) =>
                setSetting({
                  ...setting,
                  referral_bet_commission_status: value,
                })
              }
            />
            Referral commission on bets
          </label>
        </div>

        <Field label="Other settings (JSON)" hint="Advanced. Kept as-is.">
          <Textarea className="font-mono text-xs" rows={4} value={other} onChange={(e) => setOther(e.target.value)} placeholder="{}" />
        </Field>

        {error && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={Boolean(error)} loading={saving}>
            {creating ? "Add game" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
