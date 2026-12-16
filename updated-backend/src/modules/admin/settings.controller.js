const { StatusCodes } = require("http-status-codes");

const CommissionLevel = require("../../models/commission-level.model");
const CommissionSetting = require("../../models/commission-setting.model");
const FundBonusSetting = require("../../models/fund-bonus-setting.model");
const PaymentSetting = require("../../models/payment-setting.model");

// Payment settings: deposit/withdrawal limits ("amount_setting"), the sign-up
// bonus ("bonus") and the referral amount ("referalAmount"). Saving creates the row when a fresh
// database doesn't have it yet (otherwise deposits answer "Payment settings not configured").
const paymentSettings = async (req, res) => {
  const data = await PaymentSetting.find();
  res.status(StatusCodes.OK).json({ status: true, data, message: "Fetch Referal Payment Settings" });
};

const updatePaymentSettings = async (req, res) => {
  const { commission, bonus, min_withdrawal_amount, max_withdrawal_amount, min_fund_amount, max_fund_amount } = req.body;

  let data;
  if (min_withdrawal_amount || max_withdrawal_amount || min_fund_amount || max_fund_amount) {
    data = await PaymentSetting.updateOne(
      { type: "amount_setting" },
      { $set: { commission, min_withdrawal_amount, min_fund_amount, max_fund_amount, max_withdrawal_amount } },
      { upsert: true }
    );
  } else if (bonus != null) {
    data = await PaymentSetting.updateOne({ type: "bonus" }, { $set: { commission: bonus } }, { upsert: true });
  } else {
    data = await PaymentSetting.updateOne({ type: "referalAmount" }, { $set: { commission } }, { upsert: true });
  }
  res.status(StatusCodes.OK).json({ status: true, data });
};

// Per-level commission settings for deposits or winnings, merged by level.
const updateCommissionSetting = async (req, res) => {
  const { commissionProcess, commissionSetting } = req.body;
  if (!["deposit", "winning"].includes(commissionProcess)) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      status: false,
      error: "Invalid or missing commissionProcess. Must be 'deposit' or 'winning'.",
    });
  }
  if (!Array.isArray(commissionSetting)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Missing or invalid commissionSetting data." });
  }

  const doc = (await CommissionSetting.findOne({ commissionProcess })) ?? new CommissionSetting({ commissionProcess, commissionSetting: [] });
  for (const setting of commissionSetting) {
    const index = doc.commissionSetting.findIndex((item) => item.commissionLevel === setting.commissionLevel);
    if (index >= 0) doc.commissionSetting[index] = { ...doc.commissionSetting[index].toObject(), ...setting };
    else doc.commissionSetting.push(setting);
  }
  await doc.save();
  res.status(StatusCodes.OK).json({ status: true, message: "Commission setting updated successfully", data: doc });
};

const commissionSettings = async (req, res) => {
  const { commissionProcess } = req.query;
  const data = await CommissionSetting.find(commissionProcess ? { commissionProcess } : {});
  if (data.length === 0) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Commission setting(s) not found" });
  res.status(StatusCodes.OK).json({ status: true, message: "Commission setting(s) fetched successfully", data });
};

const commissionLevels = async (req, res) => {
  const filter = req.query.status !== undefined ? { status: req.query.status === "true" } : {};
  try {
    const data = await CommissionLevel.find(filter).sort({ level: 1 });
    res.status(StatusCodes.OK).json({ success: true, data });
  } catch (error) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ success: false, message: "Error fetching commission levels.", error: error.message });
  }
};

// Adds a referral level (1 = direct referrer) with its commission percent.
const createCommissionLevel = async (req, res) => {
  const level = Number(req.body.level);
  const commission = Number(req.body.commission);
  if (!Number.isInteger(level) || level < 1 || !(commission >= 0)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: "Level must be a whole number from 1 and commission a percent." });
  }
  if (await CommissionLevel.exists({ level })) {
    return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: `Level ${level} already exists.` });
  }
  const data = await CommissionLevel.create({ level, commission, status: req.body.status !== false });
  res.status(StatusCodes.OK).json({ success: true, message: "Commission level created.", data });
};

const updateCommissionLevel = async (req, res) => {
  const { level, commission, status } = req.body;
  const changes = Object.fromEntries(Object.entries({ level, commission, status }).filter(([, value]) => value !== undefined));
  try {
    const data = await CommissionLevel.findByIdAndUpdate(req.params.id, changes, { new: true, runValidators: true });
    if (!data) return res.status(StatusCodes.NOT_FOUND).json({ success: false, message: "Commission level not found." });
    res.status(StatusCodes.OK).json({ success: true, message: "Commission level updated successfully.", data });
  } catch (error) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ success: false, message: "Error updating commission level.", error: error.message });
  }
};

// Deposit bonus rules: a fixed or percentage bonus for deposits in a range.
const saveFundBonus = async (req, res) => {
  const { id, min_amount, max_amount, bonus_type, bonus_value, description, is_active } = req.body;
  if (!min_amount || !max_amount || !bonus_value) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "All fields are required." });
  }
  const fields = { min_amount, max_amount, bonus_type, bonus_value, description, ...(typeof is_active === "boolean" ? { is_active } : {}) };
  try {
    const data = id ? await FundBonusSetting.findByIdAndUpdate(id, fields, { new: true }) : await FundBonusSetting.create(fields);
    res.status(StatusCodes.OK).json({ status: true, message: `Bonus rule ${id ? "updated" : "created"} successfully.`, data });
  } catch (error) {
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ status: false, error: error.message });
  }
};

const fundBonuses = async (req, res) => {
  const data = await FundBonusSetting.find().sort({ min_amount: 1 });
  res.status(StatusCodes.OK).json({ status: true, data });
};

const deleteFundBonus = async (req, res) => {
  await FundBonusSetting.findByIdAndDelete(req.params.id);
  res.status(StatusCodes.OK).json({ status: true, message: "Bonus rule deleted." });
};

module.exports = {
  paymentSettings,
  updatePaymentSettings,
  updateCommissionSetting,
  commissionSettings,
  commissionLevels,
  createCommissionLevel,
  updateCommissionLevel,
  saveFundBonus,
  fundBonuses,
  deleteFundBonus,
};
