const axios = require("axios");
const FormData = require("form-data");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const OngoingTransaction = require("../../models/ongoing-transaction.model");
const PaymentCallback = require("../../models/payment-callback.model");
const PaymentTransaction = require("../../models/payment-transaction.model");
const { credit } = require("../../services/wallet.service");

const SEAMLESS_LOGIN_URL = "https://api.seamlesspay.global/login";

const merchantTxnId = (length = 10) => `TXN${Array.from({ length }, () => Math.floor(Math.random() * 10)).join("")}`;

// ---- UPI QR flow (pin wallet) ----

const startUpiTransaction = async (req, res) => {
  const form = new FormData();
  form.append("amount", req.body.amount);
  try {
    const response = await axios.post(config.payments.transactionUrl, form, { headers: form.getHeaders() });
    const { pinWalletTransactionId, userTrasnactionId, qr } = response.data.data;
    await OngoingTransaction.create({ user_id: req.user.userId, userTrasnactionId, pinWalletTransactionId, qr });
    res.status(StatusCodes.OK).send(response.data);
  } catch (error) {
    console.error("UPI transaction error:", error.message);
    res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Internal Server Error" });
  }
};

const upiTransactionStatus = async (req, res) => {
  const statusData = await OngoingTransaction.findOne({ userTrasnactionId: req.body.transactionId }).select("status");
  if (!statusData) return res.status(StatusCodes.NOT_FOUND).send({ status: false, message: "Transaction not found" });
  res.status(StatusCodes.OK).send({ status: true, message: "Transaction Found Successfully", statusData });
};

// Provider callback. Each reference id is stored once (unique index), so a
// replayed callback can never credit the wallet twice.
const upiCallback = async (req, res) => {
  try {
    const data = req.body.Data;
    const saved = await PaymentCallback.create({
      amount: data.PayerAmount,
      apiReferenceId: data.ApiUserReferenceId,
      transactionCompleteDate: data.TxnCompletionDate,
    });
    const transaction = await OngoingTransaction.findOneAndUpdate(
      { userTrasnactionId: data.ApiUserReferenceId },
      { $set: { status: data.TxnStatus } },
      { new: true }
    );
    await credit(transaction.user_id, parseInt(data.PayerAmount, 10), "upi_payment", false, { mainWallet: true });
    res.json(saved);
  } catch (error) {
    console.error("UPI callback error:", error.message);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).send(error);
  }
};

// ---- SeamlessPay flow ----

const seamlessToken = async () => {
  try {
    const response = await axios.post(SEAMLESS_LOGIN_URL, {
      username: config.payments.seamlessPayUserId,
      password: config.payments.seamlessPayPassword,
    });
    return response.data.data.token;
  } catch (error) {
    console.error("SeamlessPay login error:", error?.response?.data || error.message);
    throw new Error("Failed to login to SeamlessPay");
  }
};

const createUpiPayment = async (req, res) => {
  const { amount } = req.body;
  if (!amount || Number(amount) <= 0) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Valid amount is required" });
  }

  const merchant_txn_id = merchantTxnId();
  try {
    const token = await seamlessToken();
    const response = await axios.post(
      config.payments.seamlessPayApi,
      { amount, gateway_id: config.payments.gatewayId, merchant_txn_id },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    await PaymentTransaction.create({
      user_id: req.user.userId,
      transaction_id: response.data?.data?.transaction_id,
      amount,
      status: "pending",
    });
    res.status(StatusCodes.OK).json({ status: true, message: "Payment initiated successfully", data: response.data, merchant_txn_id });
  } catch (error) {
    console.error("Payment API error:", error?.response?.data || error.message);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ status: false, message: "Internal Server Error" });
  }
};

// Provider callback. Moving the transaction to "completed" and crediting
// happen once: only the request that performs the transition pays out.
const seamlessCallback = async (req, res) => {
  try {
    const { id, status } = req.body.transaction;
    const nextStatus = String(status).toLowerCase();

    const transaction = await PaymentTransaction.findOne({ transaction_id: id });
    if (!transaction) return res.status(StatusCodes.NOT_FOUND).json({ success: false, message: "Transaction not found" });
    if (transaction.status === "completed") return res.status(StatusCodes.OK).json({});

    const updated = await PaymentTransaction.findOneAndUpdate(
      { _id: transaction._id, status: { $ne: "completed" } },
      { $set: { status: nextStatus } },
      { new: false }
    );
    if (updated && nextStatus === "completed") {
      await credit(transaction.user_id, transaction.amount, "upi_payment", true);
    }
    res.status(StatusCodes.OK).json({ success: true, message: "Transaction status updated" });
  } catch (error) {
    console.error("Payment callback error:", error.message);
    res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ success: false, message: "Internal server error" });
  }
};

// Polled by the payment-status page. Accepts the id in the body or query.
const paymentStatus = async (req, res) => {
  const transaction_id = req.body?.transaction_id ?? req.query.transaction_id;
  if (!transaction_id) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "transaction_id is required" });

  const transaction = await PaymentTransaction.findOne({ transaction_id });
  if (!transaction) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Transaction not found" });

  res.status(StatusCodes.OK).json({
    status: true,
    message: "Transaction retrieved successfully",
    data: { transaction_id: transaction.transaction_id, status: transaction.status },
  });
};

module.exports = {
  startUpiTransaction,
  upiTransactionStatus,
  upiCallback,
  createUpiPayment,
  seamlessCallback,
  paymentStatus,
};
