import { ArrowLeft, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { ConnectionNote } from "@/features/sports/SportsPage";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";

import { addProblem, pickProblem, pointsText, roleName } from "./rules";
import { joinContest, saveTeam, useFantasyFixture } from "./use-fantasy";

function PlayerRow({ player, teamName, picked, blocked, onToggle }) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        disabled={!picked && Boolean(blocked)}
        aria-pressed={picked}
        className={cn("flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors sm:px-4", picked ? "bg-primary/10" : blocked ? "opacity-50" : "hover:bg-accent/30")}
      >
        <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border-2", picked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60")}>{picked && <Check className="size-3.5" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{player.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {teamName}
            {player.isPlaying === true && <span className="text-success"> · Playing</span>}
            {player.isPlaying === false && <span className="text-destructive"> · Not in the line-up</span>}
            {!picked && blocked && <span> · {blocked}</span>}
          </span>
        </span>
        {player.points !== 0 && <span className="shrink-0 text-sm font-semibold tabular-nums">{pointsText(player.points)}</span>}
      </button>
    </li>
  );
}

// Build or change a team: pick the players role by role, then the captain and
// vice-captain. The sportsbook checks the team again when it is saved.
export default function TeamBuilderPage() {
  const { fixtureId, teamId } = useParams();
  const [params] = useSearchParams();
  const joinId = params.get("join");
  const navigate = useNavigate();
  const { data, missing, setTeams } = useFantasyFixture(fixtureId);

  const [ids, setIds] = useState([]);
  const [captainId, setCaptainId] = useState(null);
  const [viceCaptainId, setViceCaptainId] = useState(null);
  const [role, setRole] = useState(null);
  const [step, setStep] = useState("pick");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Editing: start from the saved team (once, when it arrives).
  const editing = data?.teams.find((t) => t.id === teamId);
  useEffect(() => {
    if (loaded || !data) return;
    if (editing) {
      setIds(editing.playerIds);
      setCaptainId(editing.captainId);
      setViceCaptainId(editing.viceCaptainId);
    }
    setLoaded(true);
  }, [data, editing, loaded]);

  const picks = useMemo(() => (data ? ids.map((id) => data.players.find((p) => p.id === id)).filter(Boolean) : []), [data, ids]);

  if (missing) return <EmptyState className="m-6" title="This match is no longer available" />;
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <ConnectionNote />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }
  const { fixture, rules, players } = data;
  const back = `/fantasy/${fixtureId}`;
  if (!rules) return <EmptyState className="m-6" title="Fantasy is not available for this match" />;
  if (fixture.status !== "SCHEDULED") return <EmptyState className="m-6" title="The match has started" description="Teams can no longer be changed." />;
  if (teamId && loaded && !editing) return <EmptyState className="m-6" title="Team not found" />;

  // The roles in the order the rules list them; anything else comes last.
  const roles = [...rules.roles.map((r) => r.role), ...new Set(players.map((p) => p.role).filter((r) => !rules.roles.some((x) => x.role === r)))];
  const current = role ?? roles[0];
  const teamNameOf = (side) => (side === "home" ? fixture.home : fixture.away);
  const count = (test) => picks.filter(test).length;
  const problem = pickProblem(rules, picks);

  const toggle = (player) => {
    if (ids.includes(player.id)) {
      setIds(ids.filter((id) => id !== player.id));
      if (captainId === player.id) setCaptainId(null);
      if (viceCaptainId === player.id) setViceCaptainId(null);
    } else if (!addProblem(rules, picks, player)) setIds([...ids, player.id]);
  };

  const save = async () => {
    setBusy(true);
    const reply = await saveTeam({ ...(teamId ? { teamId } : {}), fixtureId, playerIds: ids, captainId, viceCaptainId });
    if (!reply.ok) {
      setBusy(false);
      return notifyError(reply.message);
    }
    setTeams(reply.teams);
    if (joinId) {
      const joined = await joinContest(joinId, reply.teamId);
      if (joined.ok) notifySuccess("Team saved and entered in the contest.");
      else notifyError(`Team saved. ${joined.message}`);
    } else notifySuccess(teamId ? "Team updated." : "Team saved.");
    navigate(back, { replace: true });
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-24">
      <ConnectionNote />
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="size-9 shrink-0">
          <Link to={back} aria-label="Back to the match">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold">{teamId ? `Edit ${editing?.name ?? "team"}` : "Create a team"}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {fixture.home} v {fixture.away}
          </p>
        </div>
      </div>

      <section className="surface-panel grid grid-cols-3 divide-x divide-border text-center">
        {[
          ["Players", `${picks.length}/${rules.teamSize}`],
          [fixture.home, `${count((p) => p.side === "home")}/${rules.maxPerSide}`],
          [fixture.away, `${count((p) => p.side === "away")}/${rules.maxPerSide}`],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 px-2 py-3">
            <p className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="font-display text-lg font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </section>

      {step === "pick" ? (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {roles.map((code) => {
              const rule = rules.roles.find((r) => r.role === code);
              const n = count((p) => p.role === code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setRole(code)}
                  aria-pressed={code === current}
                  className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", code === current ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
                >
                  {roleName(code, true)} <span className={cn("tabular-nums", rule && n < rule.min ? "text-destructive" : "opacity-70")}>{n}</span>
                </button>
              );
            })}
          </div>
          <section className="surface-panel overflow-hidden">
            <p className="border-b px-3 py-2 text-xs text-muted-foreground sm:px-4">
              {(() => {
                const rule = rules.roles.find((r) => r.role === current);
                return rule ? `Pick ${rule.min === rule.max ? rule.min : `${rule.min} to ${rule.max}`} ${roleName(current, rule.max !== 1).toLowerCase()}` : "Optional picks";
              })()}
            </p>
            <ul className="divide-y divide-border">
              {players
                .filter((p) => p.role === current && (!p.isRemoved || ids.includes(p.id)))
                .map((player) => (
                  <PlayerRow key={player.id} player={player} teamName={teamNameOf(player.side)} picked={ids.includes(player.id)} blocked={addProblem(rules, picks, player)} onToggle={() => toggle(player)} />
                ))}
            </ul>
          </section>
        </>
      ) : (
        <section className="surface-panel overflow-hidden">
          <p className="border-b px-3 py-2 text-xs text-muted-foreground sm:px-4">
            The captain scores {rules.captainMultiplier}× points and the vice-captain {rules.viceMultiplier}×.
          </p>
          <ul className="divide-y divide-border">
            {picks.map((player) => (
              <li key={player.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{player.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {roleName(player.role)} · {teamNameOf(player.side)}
                  </span>
                </span>
                {[
                  ["C", captainId, setCaptainId, viceCaptainId, setViceCaptainId, "captain"],
                  ["VC", viceCaptainId, setViceCaptainId, captainId, setCaptainId, "vice-captain"],
                ].map(([label, chosen, choose, otherChosen, clearOther, word]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={chosen === player.id}
                    aria-label={`Make ${player.name} ${word}`}
                    onClick={() => {
                      if (otherChosen === player.id) clearOther(null);
                      choose(player.id);
                    }}
                    className={cn("flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors", chosen === player.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary/40")}
                  >
                    {label}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-[var(--phone-bar,0px)] z-30 border-t bg-background/95 p-3 backdrop-blur lg:left-[var(--shell-sidebar-width)] exch:lg:left-0 exch:xl:left-[var(--shell-sidebar-width)]">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm text-muted-foreground">{step === "pick" ? (problem ?? "Your team is complete.") : !captainId ? "Choose a captain." : !viceCaptainId ? "Choose a vice-captain." : "Ready to save."}</p>
          {step === "pick" ? (
            <Button disabled={Boolean(problem)} onClick={() => setStep("captain")} className="shrink-0">
              Next
            </Button>
          ) : (
            <span className="flex shrink-0 gap-2">
              <Button variant="outline" onClick={() => setStep("pick")}>
                Back
              </Button>
              <Button disabled={busy || !captainId || !viceCaptainId} onClick={save}>
                {busy ? "Saving…" : joinId ? "Save and join" : "Save team"}
              </Button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
