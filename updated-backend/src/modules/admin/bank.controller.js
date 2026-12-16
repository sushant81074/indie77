const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const { removeUpload, storeUpload } = require("../../core/uploads");
const BankDetail = require("../../models/bank-detail.model");

// Form posts send the literal string "undefined" for empty fields.
const clean = (value) => (value === "undefined" ? null : value);

// A link to a stored file: S3 uploads are full URLs already; server ones get the API address.
const publicUrl = (location) => (/^https?:\/\//.test(location) ? location : `${config.baseUrl}/${location}`);

// Deposit accounts players pay into (bank, UPI, USDT).
const list = async (req, res) => {
  const data = await BankDetail.find({ is_deleted: false, user_id: null });
  res.status(StatusCodes.OK).json({ status: true, message: "Bank Details Fetched SuccessFully!..😍", data });
};

const create = async (req, res) => {
  const { bank, ifsc_code, ac_no, ac_holder_name, is_default, usdt_bep_address, usdt_trc_address } = req.body;
  const upi_id = req.body.upi_id || null;

  if ((usdt_bep_address || usdt_trc_address) && !req.files) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "QR code image is required for USDT BEP/TRC addresses." });
  }

  const files = req.files ?? {};
  const bepImage = usdt_bep_address && files.bep_image ? publicUrl(await storeUpload(files.bep_image, "fund-requests", { tag: "bep" })) : null;
  const trcImage = usdt_trc_address && files.trc_image ? publicUrl(await storeUpload(files.trc_image, "fund-requests", { tag: "trc" })) : null;
  const qrImage = files.qr_image ? publicUrl(await storeUpload(files.qr_image, "fund-requests", { tag: "qr" })) : null;

  if (!ac_no && !upi_id && !usdt_bep_address && !usdt_trc_address) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      status: false,
      error: "At least one payment method (Account Number, UPI, or USDT address) is required.",
    });
  }

  if (is_default && (await BankDetail.exists({ user_id: null, is_default: true, is_active: true, is_deleted: false }))) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "A default account already exists." });
  }

  const data = await BankDetail.create({
    bank: clean(bank),
    ifsc_code: clean(ifsc_code),
    ac_no: clean(ac_no),
    ac_holder_name: clean(ac_holder_name),
    is_default,
    upi_id: clean(upi_id),
    qr_image: qrImage,
    usdt_bep_address: usdt_bep_address && usdt_bep_address !== "undefined" ? { walletAddress: usdt_bep_address, image_path: bepImage } : null,
    usdt_trc_address: usdt_trc_address && usdt_trc_address !== "undefined" ? { walletAddress: usdt_trc_address, image_path: trcImage } : null,
  });
  res.status(StatusCodes.OK).json({ status: true, message: "Bank details saved successfully!", data });
};

// Toggle default/active, delete (soft; its QR images are deleted), or change the UPI id.
const update = async (req, res) => {
  const { bank_id, is_default, is_active, is_deleted, upi_id } = req.body;
  if (!bank_id) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "bank_id is required!" });

  const account = await BankDetail.findById(bank_id);
  if (!account) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Bank account not found." });

  const changes = {};
  if (is_deleted === true) {
    // A removed account's QR codes go too (from S3 or this server); the record stays for old deposits.
    await Promise.all([account.qr_image, account.usdt_bep_address?.image_path, account.usdt_trc_address?.image_path].map((file) => removeUpload(file).catch(() => false)));
    Object.assign(changes, { is_deleted: true, is_active: false, is_default: false, qr_image: null });
    if (account.usdt_bep_address?.image_path) changes["usdt_bep_address.image_path"] = null;
    if (account.usdt_trc_address?.image_path) changes["usdt_trc_address.image_path"] = null;
  }
  if (typeof is_default === "boolean") {
    if (is_default) {
      if (!account.is_active) {
        return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Only an active account can be set as default!" });
      }
      await BankDetail.updateMany({ _id: { $ne: bank_id } }, { $set: { is_default: false } });
    }
    changes.is_default = is_default;
  }
  if (typeof is_active === "boolean") changes.is_active = is_active;
  if (upi_id) changes.upi_id = upi_id;

  if (Object.keys(changes).length === 0) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "No valid fields provided to update." });
  }
  await BankDetail.updateOne({ _id: bank_id }, { $set: changes });
  res.status(StatusCodes.OK).json({ status: true, message: "Bank details updated successfully! ✅" });
};

module.exports = { list, create, update };
