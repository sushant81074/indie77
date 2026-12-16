import { useQuery } from "@tanstack/react-query";
import { Copy, Link2, Share2, TrendingUp, Users } from "lucide-react";

import { userApi } from "@/api/user";
import { useProfile } from "@/features/account/profile-query";
import { copyText } from "@/lib/clipboard";
import { Button } from "@/ui/button";
import { EmptyState } from "@/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";

// Same app, register screen, with the player's referral code pre-filled.
const inviteLinkFor = (code) =>
  `${window.location.origin}${window.location.pathname}#/register?referralCode=${code ?? "-"}`;

const teamMetrics = [
  { label: "Number of register", direct: "direct_subordinates_count", team: "team_subordinates_count" },
  { label: "Deposit number", direct: "DirectSubordinatesDepositNumber", team: "TeamSubordinatesDepositNumber" },
  { label: "Deposit amount", direct: "DirectSubordinatesDepositAmount", team: "TeamSubordinatesDepositAmount" },
  {
    label: "Number of people making first deposit",
    direct: "NumberOfDirectSubOrdinateThatHaveDoneFirstDeposit",
    team: "NumberOfTeamSubOrdinateThatHaveDoneFirstDeposit",
  },
];

export default function PromotionsPage() {
  const { data: profile } = useProfile();
  const { data: referRes } = useQuery({ queryKey: ["promotions", "refer-history"], queryFn: userApi.getReferHistory });
  const { data: teamRes } = useQuery({ queryKey: ["promotions", "team"], queryFn: userApi.getTeamDetails });
  const { data: commissionRes } = useQuery({ queryKey: ["promotions", "commission"], queryFn: userApi.getCommission });

  const referrals = referRes?.status ? referRes.referData?.[0]?.referred_users ?? [] : [];
  const team = teamRes?.status ? teamRes.referData?.[0] ?? {} : {};
  const commission = commissionRes?.status ? commissionRes.data?.totalUnsettledAmount ?? 0 : 0;
  const inviteLink = inviteLinkFor(profile?.user?.referral_code);

  const shareOnWhatsApp = () => {
    const text = `Check this out: ${inviteLink}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="space-y-6">
          <section className="surface-panel relative overflow-hidden p-6">
            <div className="absolute -left-16 -top-16 size-56 rounded-full bg-success/15 blur-3xl" />
            <div className="relative space-y-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-success/15 text-success">
                <TrendingUp className="size-5" />
              </span>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Yesterday&apos;s total commission</p>
              <p className="font-display text-4xl font-bold tabular-nums text-gold-gradient">{commission}</p>
              <p className="text-sm text-muted-foreground">Upgrade the level to increase commission income</p>
            </div>
          </section>

          <section className="surface-panel space-y-4 p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Link2 className="size-5" />
              </span>
              <div>
                <p className="font-semibold">Copy Invitation Link</p>
                <p className="text-xs text-muted-foreground">Referral code {profile?.user?.referral_code ?? "-"}</p>
              </div>
            </div>
            <p className="break-all rounded-xl border bg-background/50 px-4 py-3 font-mono text-xs">{inviteLink}</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => copyText(inviteLink)}>
                <Copy /> Copy link
              </Button>
              <Button variant="success" onClick={shareOnWhatsApp}>
                <Share2 /> Share
              </Button>
            </div>
          </section>
        </div>

        <section className="surface-panel overflow-hidden">
          <div className="flex items-center gap-3 border-b p-6">
            <Users className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">Team overview</h2>
          </div>
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] text-sm">
            <div className="border-b bg-background/40 px-6 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground" />
            <div className="border-b bg-background/40 px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Direct subordinates
            </div>
            <div className="border-b bg-background/40 px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Team subordinates
            </div>
            {teamMetrics.map(({ label, direct, team: teamKey }) => (
              <div key={label} className="contents">
                <div className="border-b px-6 py-4 text-muted-foreground">{label}</div>
                <div className="border-b px-6 py-4 text-right font-display text-lg font-semibold tabular-nums">{team?.[direct] ?? "—"}</div>
                <div className="border-b px-6 py-4 text-right font-display text-lg font-semibold tabular-nums">{team?.[teamKey] ?? "—"}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="surface-panel p-2">
        <h2 className="px-4 pb-2 pt-4 text-lg font-semibold">Referral history</h2>
        {referrals.length === 0 ? (
          <EmptyState title="No Refer History" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Mobile</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {referrals.map((row, index) => (
                <TableRow key={row._id ?? index}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">{row.email ?? "—"}</TableCell>
                  <TableCell>{row.mobile}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
