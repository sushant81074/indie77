const mongoose = require("mongoose");

// A closed commission period for one party (services/agent-commission.service.js): what the panel's
// share, a manager or an agent earned from house profit over the period, frozen when the period
// is closed, and whether it has been paid. Losses (negative profit) are carried into the next
// invoice of the same party instead of being owed.
const CommissionInvoiceSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    cycle: { type: String, enum: ["weekly", "fortnightly", "monthly"], required: true },
    // Days in the report timezone, both counted.
    from: { type: String, required: true },
    to: { type: String, required: true },
    // "panel": the client's share and the provider's (super admin's); "manager"; "agent".
    kind: { type: String, enum: ["panel", "manager", "agent"], required: true },
    party: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    name: { type: String, default: "" },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    // Players and money over the period (the same figures as the live statement).
    figures: { type: mongoose.Schema.Types.Mixed, default: {} },
    // The percentages used and the amounts: `amount` is this period's share, `carried_in` a loss
    // brought from the previous invoice, `payable` what is owed (never below 0), `carried_out`
    // the loss passed on.
    shares: { type: mongoose.Schema.Types.Mixed, default: {} },
    amount: { type: Number, default: 0 },
    carried_in: { type: Number, default: 0 },
    payable: { type: Number, default: 0 },
    carried_out: { type: Number, default: 0 },
    status: { type: String, enum: ["unpaid", "paid", "nothing_due"], default: "unpaid" },
    paid_at: { type: Date, default: null },
    paid_by: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    note: { type: String, default: "" },
    closed_by: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true, minimize: false },
);
CommissionInvoiceSchema.index({ kind: 1, party: 1, from: -1 });
CommissionInvoiceSchema.index({ from: 1, to: 1 });

module.exports = mongoose.model("CommissionInvoice", CommissionInvoiceSchema);
