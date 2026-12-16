import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUp, Eye, EyeOff, ImagePlus, Megaphone, MessageCircle, Plus, RotateCcw, Save, Trash2, UserPlus } from "lucide-react";

import { siteApi } from "@/api/admin";
import { assetUrl } from "@/config/env";
import { notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { Field, PageHeader, Panel } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";
import { Textarea } from "@/ui/textarea";

// The player site's own settings, set here and read by the site when it opens:
// the home banners (images in S3), the notice, the order of game genres and games, whether players may sign up, and the WhatsApp
// number players are sent to when a code can't be sent.

const MODES = [
  { value: "ticker", label: "Scrolling line", hint: "Runs across the top of every page." },
  { value: "popup", label: "Popup", hint: "Shown once to each player; a changed notice shows again." },
  { value: "both", label: "Both", hint: "The scrolling line, and the popup once." },
];

const move = (list, from, to) => {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** The editor's genres: the saved order, then whatever the saved order doesn't mention, as the site shows them. */
const startingGenres = (catalog, lobby) => {
  const byId = Object.fromEntries(catalog.map((g) => [g.id, g]));
  const saved = lobby?.genres ?? [];
  const placed = new Set(saved.flatMap((g) => g.games ?? []));
  const unplaced = (id) => (byId[id]?.games ?? []).map((game) => game.id).filter((id2) => !placed.has(id2));
  const known = new Set(catalog.flatMap((g) => g.games.map((game) => game.id)));
  const listed = saved.map((g) => ({
    id: g.id,
    title: g.title ?? "",
    defaultTitle: byId[g.id]?.title ?? "",
    custom: !byId[g.id],
    hidden: Boolean(g.hidden),
    games: [...(g.games ?? []).filter((id) => known.has(id)), ...unplaced(g.id)],
  }));
  const mentioned = new Set(saved.map((g) => g.id));
  const rest = catalog.filter((g) => !mentioned.has(g.id)).map((g) => ({ id: g.id, title: "", defaultTitle: g.title, custom: false, hidden: false, games: g.games.map((game) => game.id) }));
  return [...listed, ...rest];
};

const slug = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "genre";

export default function SitePage() {
  const { data, isLoading } = useQuery({ queryKey: ["site-settings"], queryFn: () => siteApi.get().then((r) => r.data) });
  return (
    <div>
      <PageHeader title="Player site" description="What players see: the home banners, a notice, the order of game genres and games in the lobby, and who makes player accounts. The site picks up changes when it is next opened or refreshed." />
      {isLoading || !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <Tabs defaultValue="banners" className="space-y-4">
          <TabsList>
            <TabsTrigger value="banners">Banners</TabsTrigger>
            <TabsTrigger value="notice">Notice</TabsTrigger>
            <TabsTrigger value="lobby">Lobby order</TabsTrigger>
            <TabsTrigger value="signup">Player accounts</TabsTrigger>
          </TabsList>
          <TabsContent value="banners">
            <BannersTab banners={data.banners ?? []} />
          </TabsContent>
          <TabsContent value="notice">
            <NoticeTab notice={data.notice} />
          </TabsContent>
          <TabsContent value="lobby">
            <LobbyTab catalog={data.catalog} lobby={data.lobby} />
          </TabsContent>
          <TabsContent value="signup" className="space-y-4">
            <SignupTab open={data.signup.open} />
            <HelpTab help={data.help} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function NoticeTab({ notice }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ enabled: Boolean(notice?.enabled), text: notice?.text ?? "", mode: notice?.mode ?? "ticker" });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const res = await siteApi.saveNotice(form);
      if (res.status) {
        notifySuccess(form.enabled ? "Notice saved. Players see it the next time the site opens." : "Notice saved (off).");
        queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  const mode = MODES.find((m) => m.value === form.mode);
  return (
    <Panel title="Notice for players" description="A message on the player site: news, offers, maintenance times.">
      <div className="max-w-2xl space-y-4">
        <label className="flex items-center gap-3">
          <Switch checked={form.enabled} onCheckedChange={(enabled) => setForm({ ...form, enabled })} />
          <span className="text-sm font-medium">{form.enabled ? "Showing on the site" : "Off"}</span>
        </label>
        <Field label="Message" hint={`${form.text.length}/500`}>
          <Textarea value={form.text} maxLength={500} rows={3} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="e.g. Deposits are instant today. IPL markets are live!" />
        </Field>
        <Field label="Show it as" hint={mode?.hint}>
          <Select value={form.mode} onValueChange={(value) => setForm({ ...form, mode: value })}>
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODES.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {form.text.trim() && form.mode !== "popup" && (
          <div className="flex items-center gap-2 overflow-hidden rounded-md border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm">
            <Megaphone className="size-4 shrink-0 text-primary" />
            <span className="truncate">{form.text.trim()}</span>
          </div>
        )}
        <Button onClick={save} loading={saving}>
          <Save /> Save notice
        </Button>
      </div>
    </Panel>
  );
}

function LobbyTab({ catalog, lobby }) {
  const queryClient = useQueryClient();
  const names = useMemo(() => Object.fromEntries(catalog.flatMap((g) => g.games.map((game) => [game.id, game.name]))), [catalog]);
  const [genres, setGenres] = useState(() => startingGenres(catalog, lobby));
  const [hidden, setHidden] = useState(() => new Set(lobby?.hidden_games ?? []));
  const [openGenre, setOpenGenre] = useState(null);
  const [newGenre, setNewGenre] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setGenres(startingGenres(catalog, lobby));
    setHidden(new Set(lobby?.hidden_games ?? []));
    setDirty(false);
  }, [catalog, lobby]);

  const change = (next) => {
    setGenres(next);
    setDirty(true);
  };
  const patch = (index, fields) => change(genres.map((g, i) => (i === index ? { ...g, ...fields } : g)));
  const moveGame = (from, gameIndex, toGenre) => {
    const game = genres[from].games[gameIndex];
    change(genres.map((g, i) => (i === from ? { ...g, games: g.games.filter((_, j) => j !== gameIndex) } : g.id === toGenre ? { ...g, games: [...g.games, game] } : g)));
  };
  const toggleGame = (id) => {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setHidden(next);
    setDirty(true);
  };
  const addGenre = () => {
    const title = newGenre.trim();
    if (!title) return;
    let id = `my-${slug(title)}`;
    for (let n = 2; genres.some((g) => g.id === id); n += 1) id = `my-${slug(title)}-${n}`;
    change([{ id, title, defaultTitle: "", custom: true, hidden: false, games: [] }, ...genres]);
    setNewGenre("");
    setOpenGenre(id);
  };

  const save = async (body) => {
    setSaving(true);
    try {
      const res = await siteApi.saveLobby(body);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  const saveOrder = () => save({ genres: genres.map(({ id, title, hidden: off, games }) => ({ id, title, hidden: off, games })), hidden_games: [...hidden] });

  return (
    <Panel
      title="Lobby order"
      description="The genres from top to bottom, and the games in each from first to last. Rename a genre, hide it, make your own, move a game to another genre or hide it. New games appear at the end of their genre by themselves."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => save({ reset: true })} disabled={saving || !lobby}>
            <RotateCcw /> Site&apos;s own order
          </Button>
          <Button size="sm" onClick={saveOrder} loading={saving} disabled={!dirty}>
            <Save /> Save order
          </Button>
        </div>
      }
    >
      <div className="mb-4 flex max-w-md gap-2">
        <Input value={newGenre} maxLength={40} onChange={(e) => setNewGenre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addGenre()} placeholder="A new genre, e.g. Top picks" className="h-9" />
        <Button variant="outline" size="sm" className="h-9" onClick={addGenre} disabled={!newGenre.trim()}>
          <Plus /> Add genre
        </Button>
      </div>
      <ol className="space-y-2">
        {genres.map((genre, index) => {
          const open = openGenre === genre.id;
          const shown = genre.games.filter((id) => !hidden.has(id)).length;
          return (
            <li key={genre.id} className={cn("rounded-lg border", genre.hidden && "opacity-60")}>
              <div className="flex flex-wrap items-center gap-2 p-2">
                <span className="w-6 text-center text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                <button type="button" onClick={() => setOpenGenre(open ? null : genre.id)} className="flex items-center rounded p-1 hover:bg-accent" aria-label={open ? "Close" : "Open"} aria-expanded={open}>
                  <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} />
                </button>
                <Input value={genre.title} placeholder={genre.defaultTitle || "Genre name"} maxLength={40} onChange={(e) => patch(index, { title: e.target.value })} className="h-8 w-56" aria-label="Genre name" />
                <Badge variant="outline" className="tabular-nums">
                  {shown} game{shown === 1 ? "" : "s"}
                </Badge>
                {genre.custom && <Badge variant="secondary">Your own</Badge>}
                {genre.hidden && <Badge variant="destructive">Hidden</Badge>}
                <div className="ml-auto flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => change(move(genres, index, 0))} disabled={index === 0} aria-label="Move to the top">
                    <ChevronsUp />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => change(move(genres, index, index - 1))} disabled={index === 0} aria-label="Move up">
                    <ArrowUp />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => change(move(genres, index, index + 1))} disabled={index === genres.length - 1} aria-label="Move down">
                    <ArrowDown />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8" onClick={() => patch(index, { hidden: !genre.hidden })} aria-label={genre.hidden ? "Show genre" : "Hide genre"}>
                    {genre.hidden ? <EyeOff /> : <Eye />}
                  </Button>
                  {genre.custom && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive"
                      // Its games go back to where the site lists them.
                      onClick={() => change(genres.filter((_, i) => i !== index))}
                      aria-label="Remove genre"
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </div>
              {open && (
                <ol className="space-y-1 border-t bg-muted/20 p-2">
                  {genre.games.length === 0 && <li className="px-2 py-1 text-sm text-muted-foreground">No games here yet: move games in from another genre.</li>}
                  {genre.games.map((id, gameIndex) => (
                    <li key={id} className={cn("flex flex-wrap items-center gap-2 rounded-md bg-card px-2 py-1", hidden.has(id) && "opacity-50")}>
                      <span className="w-6 text-center text-xs tabular-nums text-muted-foreground">{gameIndex + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{names[id] ?? id}</span>
                      <Select value="" onValueChange={(to) => moveGame(index, gameIndex, to)}>
                        <SelectTrigger className="h-8 w-40 text-xs" aria-label="Move to genre">
                          <SelectValue placeholder="Move to genre…" />
                        </SelectTrigger>
                        <SelectContent>
                          {genres
                            .filter((g) => g.id !== genre.id)
                            .map((g) => (
                              <SelectItem key={g.id} value={g.id}>
                                {g.title || g.defaultTitle}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => patch(index, { games: move(genre.games, gameIndex, 0) })} disabled={gameIndex === 0} aria-label="First">
                        <ChevronsUp />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => patch(index, { games: move(genre.games, gameIndex, gameIndex - 1) })} disabled={gameIndex === 0} aria-label="Up">
                        <ArrowUp />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => patch(index, { games: move(genre.games, gameIndex, gameIndex + 1) })} disabled={gameIndex === genre.games.length - 1} aria-label="Down">
                        <ArrowDown />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => toggleGame(id)} aria-label={hidden.has(id) ? "Show game" : "Hide game"}>
                        {hidden.has(id) ? <EyeOff /> : <Eye />}
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function SignupTab({ open }) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const set = async (next) => {
    setSaving(true);
    try {
      const res = await siteApi.saveSignup(next);
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Panel title="Who makes player accounts" description="By default players can't sign themselves up: an admin or manager adds each one on the Players page (and may put them under an agent). Agents don't add players.">
      <div className="max-w-2xl space-y-4">
        <label className="flex items-center gap-3">
          <Switch checked={open} disabled={saving} onCheckedChange={set} />
          <span className="text-sm font-medium">{open ? "Players can also sign up on the site" : "Only the admin panel makes accounts"}</span>
        </label>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <UserPlus className="size-4" /> While sign-up is off, the site hides Register and refuses new numbers; existing players sign in as before.
        </p>
      </div>
    </Panel>
  );
}

// The WhatsApp number behind "Get your ID on WhatsApp" (sign-up) and "Get help on WhatsApp"
// (login by code), shown when a code can't be sent or doesn't arrive.
function HelpTab({ help }) {
  const queryClient = useQueryClient();
  const [whatsapp, setWhatsapp] = useState(help?.whatsapp ?? "");
  const [saving, setSaving] = useState(false);
  useEffect(() => setWhatsapp(help?.whatsapp ?? ""), [help?.whatsapp]);
  const save = async () => {
    setSaving(true);
    try {
      const res = await siteApi.saveHelp(whatsapp.trim());
      if (res.status) {
        notifySuccess(res.message);
        queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      }
    } catch {
      // The toast says why.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Panel
      title="WhatsApp for IDs and help"
      description="When a code can't be sent or doesn't arrive, players get a button to this WhatsApp: on sign-up to get an ID from an agent (who adds them on the Players page), on login for help."
    >
      <div className="max-w-2xl space-y-4">
        <Field label="WhatsApp number" hint="With the country code. Leave empty to use the brand's support WhatsApp.">
          <Input value={whatsapp} maxLength={40} inputMode="tel" onChange={(e) => setWhatsapp(e.target.value)} placeholder="+91 98765 43210" className="w-64" />
        </Field>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MessageCircle className="size-4" /> The button opens WhatsApp with a ready message that includes the player&apos;s mobile number.
        </p>
        <Button onClick={save} loading={saving}>
          <Save /> Save WhatsApp
        </Button>
      </div>
    </Panel>
  );
}

const MAX_BANNER_BYTES = 2 * 1024 * 1024;
const LINK_HINT = "Optional. A page of the site (e.g. /casino-list, /sports?sport=CRICKET, /deposit) or a full web address.";

/** The home banners: upload, order, switch off, retitle, relink, remove. Shown on every skin's home. */
function BannersTab({ banners }) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState(banners);
  const [file, setFile] = useState(null);
  const [picker, setPicker] = useState(0); // a new key clears the file input after an upload
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => setItems(banners), [banners]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["site-settings"] });
  const changed = JSON.stringify(items) !== JSON.stringify(banners);
  const edit = (id, patch) => setItems((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const run = async (key, call) => {
    setBusy(key);
    try {
      const res = await call();
      if (res.status) {
        notifySuccess(res.message);
        refresh();
        return true;
      }
    } catch {
      // The toast says why.
    } finally {
      setBusy("");
    }
    return false;
  };

  const upload = async () => {
    const form = new FormData();
    form.append("image", file);
    if (title.trim()) form.append("title", title.trim());
    if (link.trim()) form.append("link", link.trim());
    if (await run("add", () => siteApi.addBanner(form))) {
      setFile(null);
      setPicker((n) => n + 1);
      setTitle("");
      setLink("");
    }
  };
  const tooBig = file && file.size > MAX_BANNER_BYTES;

  return (
    <div className="space-y-4">
      <Panel
        title="Add a banner"
        description="Shown at the top of the home page on the website and the app, turning every six seconds. Use a wide image (about 1200 × 400, JPG, PNG or WebP, under 2 MB). With no banners, the site shows its own."
      >
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <Field label="Image" hint={tooBig ? "This image is over 2 MB: make it smaller." : "Stored in S3, not on the server."}>
            <Input key={picker} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Title" hint="Optional: read out to screen readers.">
            <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="100% first deposit bonus" />
          </Field>
          <Field label="Opens" hint={LINK_HINT} className="sm:col-span-2">
            <Input value={link} maxLength={300} onChange={(e) => setLink(e.target.value)} placeholder="/deposit" />
          </Field>
        </div>
        <Button className="mt-4" onClick={upload} loading={busy === "add"} disabled={!file || tooBig}>
          <ImagePlus /> Upload banner
        </Button>
      </Panel>

      <Panel title="Banners" description="In the order players see them. Hidden ones stay here but aren't shown. Save after reordering or editing.">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No banners yet: the site shows its own.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((item, i) => (
              <li key={item.id} className={cn("flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center", !item.active && "opacity-60")}>
                <a href={assetUrl(item.image)} target="_blank" rel="noreferrer" className="shrink-0">
                  <img src={assetUrl(item.image)} alt="" className="h-20 w-60 rounded-md border object-cover" />
                </a>
                <div className="grid min-w-0 flex-1 gap-2">
                  <Input value={item.title ?? ""} maxLength={80} onChange={(e) => edit(item.id, { title: e.target.value })} placeholder="Title" />
                  <Input value={item.link ?? ""} maxLength={300} onChange={(e) => edit(item.id, { link: e.target.value })} placeholder="Opens (optional)" />
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => setItems((list) => move(list, i, i - 1))}>
                    <ArrowUp />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => setItems((list) => move(list, i, i + 1))}>
                    <ArrowDown />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={item.active ? "Hide" : "Show"} onClick={() => edit(item.id, { active: !item.active })}>
                    {item.active ? <Eye /> : <EyeOff />}
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete banner" loading={busy === item.id} onClick={() => run(item.id, () => siteApi.removeBanner(item.id))}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
          <div className="mt-4 flex gap-2">
            <Button onClick={() => run("save", () => siteApi.saveBanners(items.map(({ id, title: t, link: l, active }) => ({ id, title: t, link: l, active }))))} loading={busy === "save"} disabled={!changed}>
              <Save /> Save banners
            </Button>
            <Button variant="outline" onClick={() => setItems(banners)} disabled={!changed}>
              <RotateCcw /> Undo changes
            </Button>
          </div>
        )}
      </Panel>
    </div>
  );
}
