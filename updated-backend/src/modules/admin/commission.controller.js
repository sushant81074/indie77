const { StatusCodes } = require("http-status-codes");

const commission = require("../../services/agent-commission.service");

// Commissions (services/agent-commission.service.js): the live statement for any period, closing a
// period into invoices, and marking them paid. Owners and admins see everything and set the
// panel's share; finance closes periods and marks invoices paid; a manager sees itself and its
// agents; an agent sees itself (through /admin/agent/commissions).

const viewerOf = (req) => (req.platform ? { id: null, role: "owner" } : { id: req.admin?.id ?? null, role: req.admin?.role ?? "owner" });
const refuse = (res, error) => {
  if (error instanceof commission.Invalid) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: error.message });
  throw error;
};

/** The payout settings and the recent periods of a cycle (`?cycle=`), each with whether it is closed. */
const overview = async (req, res) => {
  const settings = await commission.settings();
  const cycle = commission.CYCLES.includes(req.query.cycle) ? req.query.cycle : settings.cycle;
  const periods = commission.recentPeriods(cycle, 12);
  const closed = await commission.invoices({ from: periods[periods.length - 1].from, to: periods[0].to, kind: "panel" });
  const closedRanges = closed.map((i) => [i.from, i.to]);
  res.json({
    status: true,
    data: {
      settings,
      cycle,
      today: commission.today(),
      periods: periods.map((p) => ({ ...p, closed: closedRanges.some(([f, t]) => f <= p.to && t >= p.from) })),
    },
  });
};

/** The live statement for `?from=&to=` (days), narrowed to what the viewer may see. */
const statement = async (req, res) => {
  try {
    const data = await commission.statement({ from: req.query.from, to: req.query.to });
    res.json({ status: true, data: commission.scoped(data, viewerOf(req)) });
  } catch (error) {
    refuse(res, error);
  }
};

const saveSettings = async (req, res) => {
  try {
    res.json({ status: true, message: "Commission settings saved.", data: await commission.saveSettings(req.body, req.admin?.id) });
  } catch (error) {
    refuse(res, error);
  }
};

/** Closes a period: { cycle, from }. */
const close = async (req, res) => {
  try {
    const { period, invoices } = await commission.closePeriod(req.body ?? {}, req.admin?.id ?? null);
    res.json({ status: true, message: `Closed ${period.from} to ${period.to}: ${invoices} invoices.`, data: { period, invoices } });
  } catch (error) {
    refuse(res, error);
  }
};

/** Reopens a closed period: { from, to }, while nothing in it is paid. */
const reopen = async (req, res) => {
  try {
    const { removed } = await commission.reopenPeriod(req.body ?? {});
    res.json({ status: true, message: `Reopened: ${removed} invoices removed.` });
  } catch (error) {
    refuse(res, error);
  }
};

const invoices = async (req, res) => {
  res.json({ status: true, data: await commission.invoices(req.query, viewerOf(req)) });
};

const invoice = async (req, res) => {
  const row = await commission.invoice(req.params.id, viewerOf(req));
  if (!row) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Invoice not found." });
  res.json({ status: true, data: row });
};

/** Marks an invoice paid or unpaid: { paid, note? }. */
const setPaid = async (req, res) => {
  try {
    const row = await commission.setPaid(req.params.id, req.body ?? {}, req.admin?.id ?? null);
    if (!row) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Invoice not found." });
    res.json({ status: true, message: row.status === "paid" ? "Marked paid." : "Marked unpaid.", data: row });
  } catch (error) {
    refuse(res, error);
  }
};

/** An agent's own: this period's statement so far, and its invoices. */
const agentOwn = async (req, res) => {
  const viewer = viewerOf(req);
  const settings = await commission.settings();
  const period = commission.periodOf(settings.cycle, commission.today());
  const data = commission.scoped(await commission.statement(period), viewer);
  res.json({ status: true, data: { period, panel_share: data.panel_share, me: data.agents[0] ?? null, invoices: await commission.invoices({}, viewer) } });
};

module.exports = { overview, statement, saveSettings, close, reopen, invoices, invoice, setPaid, agentOwn };
