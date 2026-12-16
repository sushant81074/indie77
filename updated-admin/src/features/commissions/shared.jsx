import { Printer } from "lucide-react";

import { formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";

// Pieces the Commissions page and the agent's home share.

export const CYCLES = [
  { value: "weekly", label: "Weekly" },
  { value: "fortnightly", label: "15 days" },
  { value: "monthly", label: "30 days (monthly)" },
];
export const cycleLabel = (value) => CYCLES.find((c) => c.value === value)?.label ?? value;

const day = (value) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
export const periodLabel = (from, to) => `${day(from)} – ${day(to)}`;

const STATUS = {
  unpaid: { label: "Unpaid", variant: "default" },
  paid: { label: "Paid", variant: "success" },
  nothing_due: { label: "Nothing due", variant: "outline" },
};
export function InvoiceStatus({ status }) {
  const s = STATUS[status] ?? { label: status, variant: "outline" };
  return <Badge variant={s.variant}>{s.label}</Badge>;
}

export const KIND_LABEL = { panel: "Panel", manager: "Manager", agent: "Agent" };

/** A money amount, red when negative. */
export function Money({ value, strong }) {
  const n = Number(value ?? 0);
  return <span className={`tabular-nums ${n < 0 ? "text-destructive" : ""} ${strong ? "font-semibold" : ""}`}>{formatINR(n)}</span>;
}

const escape = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Opens an invoice as a plain page and prints it (the browser can save it as a PDF). */
export function printInvoice(invoice, brand = "") {
  const f = invoice.figures ?? {};
  const sh = invoice.shares ?? {};
  const rows = [
    ["Players", f.players ?? 0],
    ["New players", f.new_players ?? 0],
    ["Players who deposited", f.depositors ?? 0],
    ["Deposits", formatINR(f.deposits)],
    ["Withdrawals", formatINR(f.withdrawals)],
    ["Turnover", formatINR(f.turnover)],
    ["House profit (GGR)", formatINR(f.ggr)],
  ];
  const split =
    invoice.kind === "panel"
      ? [
          [`Provider's share (${sh.provider_share_pct ?? 0}%)`, formatINR(sh.provider_amount)],
          [`Panel's share (${sh.panel_share ?? 0}%)`, formatINR(sh.gross)],
          ["To managers and agents", formatINR(sh.to_managers_and_agents)],
        ]
      : invoice.kind === "manager"
        ? [
            [`Manager's pot (${sh.share_pct ?? 0}% of the panel's ${sh.panel_share ?? 0}%)`, formatINR(sh.pot)],
            ["To its agents", formatINR(sh.to_agents)],
          ]
        : [[`Agent's share (${sh.share_pct ?? 0}% of ${formatINR(sh.base)})`, formatINR(invoice.amount)]];
  const totals = [
    ["This period", formatINR(invoice.amount)],
    ["Loss brought forward", formatINR(invoice.carried_in)],
    ["Payable", formatINR(invoice.payable)],
    ...(invoice.carried_out < 0 ? [["Loss carried to next period", formatINR(invoice.carried_out)]] : []),
  ];
  const table = (list) => list.map(([k, v]) => `<tr><td>${escape(k)}</td><td class="r">${escape(v)}</td></tr>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(invoice.number)}</title>
<style>body{font:14px system-ui,sans-serif;margin:40px;color:#111}h1{font-size:20px;margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}td{padding:6px 4px;border-bottom:1px solid #ddd}.r{text-align:right}.muted{color:#666}.total td{font-weight:600}</style>
</head><body>
<h1>${escape(brand || "Commission")} statement</h1>
<p class="muted">${escape(invoice.number)} · ${escape(cycleLabel(invoice.cycle))} · ${escape(periodLabel(invoice.from, invoice.to))}</p>
<p><b>${escape(KIND_LABEL[invoice.kind])}:</b> ${escape(invoice.name)}</p>
<table>${table(rows)}</table><table>${table(split)}</table><table class="total">${table(totals)}</table>
<p>Status: <b>${escape(STATUS[invoice.status]?.label ?? invoice.status)}</b>${invoice.paid_at ? ` on ${escape(new Date(invoice.paid_at).toLocaleDateString("en-IN"))}` : ""}${invoice.note ? ` · ${escape(invoice.note)}` : ""}</p>
<script>window.onload=()=>window.print()</script></body></html>`;
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
}

export function PrintButton({ invoice }) {
  return (
    <Button size="sm" variant="outline" onClick={() => printInvoice(invoice, document.title.split("·")[0].trim())}>
      <Printer /> Print
    </Button>
  );
}
