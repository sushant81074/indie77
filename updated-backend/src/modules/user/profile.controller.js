const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const { hasErrors, rejectForm } = require("../../core/http");
const { imageProblem, storeBuffer, storeUpload, useS3 } = require("../../core/uploads");
const BankDetail = require("../../models/bank-detail.model");
const User = require("../../models/user.model");

const PROFILE_FIELDS = "mobile name email isVerified wallet_balance aadhar_no aadhar_image createdAt referral_code image bonus_wallet_balance";

const AADHAAR_PATTERN = /^[2-9]{1}[0-9]{3}[0-9]{4}[0-9]{4}$/;
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

// A player without a picture gets a generated pattern avatar (5x5 mirrored
// blocks in a colour from their id). It is made here, never fetched from
// another site, and contains nothing but shapes we draw.
const avatarSvg = (userId) => {
  const hash = crypto.createHash("sha256").update(String(userId)).digest();
  const hue = Math.round((hash[0] / 255) * 360);
  const cells = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if (hash[1 + row * 3 + col] % 2 === 0) continue;
      for (const x of new Set([col, 4 - col])) cells.push(`<rect x="${10 + x * 16}" y="${10 + row * 16}" width="16" height="16"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl(${hue},45%,18%)"/><g fill="hsl(${hue},75%,62%)">${cells.join("")}</g></svg>`;
};

const assignAvatar = async (userId) => {
  // In S3 when uploads go there (core/uploads.js); otherwise public/uploads/<id>_avatar.svg as before.
  let location;
  if (useS3()) {
    location = await storeBuffer(Buffer.from(avatarSvg(userId)), "avatars", `${userId}.svg`, "image/svg+xml");
  } else {
    const fileName = `${userId}_avatar.svg`;
    const filePath = path.join(config.publicDir, "uploads", fileName);
    if (!fs.existsSync(filePath)) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      await fs.promises.writeFile(filePath, avatarSvg(userId));
    }
    location = `/uploads/${fileName}`;
  }
  await User.updateOne({ _id: userId }, { $set: { image: location } });
  return location;
};

const profile = async (req, res) => {
  const userId = req.user.userId;
  const user = await User.findOne({ _id: userId }).select(PROFILE_FIELDS);
  if (!user) return res.status(StatusCodes.UNAUTHORIZED).json({ message: "User does not exist.", status: false });

  if (!user.image) user.image = await assignAvatar(userId);

  const bankDetail = await BankDetail.findOne({ user_id: userId }).select("-user_id -createdAt -__v");
  res.status(StatusCodes.OK).json({
    message: "User Detail.",
    data: { user, bankDetail, profileCompleteStatus: Boolean(bankDetail) },
    status: true,
  });
};

// Server-to-server profile lookup by mobile number.
const profileByMobile = async (req, res) => {
  const mobile = req.body?.mobile || null;
  if (!mobile) return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Invalid Mobile Number" });

  const user = await User.findOne({ mobile }).select(
    "mobile name email isVerified wallet_balance aadhar_no aadhar_image createdAt referral_code image"
  );
  if (!user) return res.status(StatusCodes.BAD_REQUEST).json({ message: "User does not exist.", status: false });

  const bankDetail = await BankDetail.findOne({ user_id: user._id }).select("-user_id  -createdAt -__v");
  res.status(StatusCodes.OK).json({
    message: "User Detail.",
    data: { user, bankDetail, profileCompleteStatus: Boolean(bankDetail) },
    status: true,
  });
};

const updateProfile = async (req, res) => {
  const userId = req.user.userId;
  const user = await User.findOne({ _id: userId });
  if (!user) return res.status(StatusCodes.BAD_REQUEST).json({ message: "User does not exits.", status: false });

  const { name, aadhar_no, bank, ifsc_code, ac_no, ac_holder_name } = req.body;
  const formErrors = {};
  if (!aadhar_no) formErrors.aadhar_no = "Aadhar number is required.";
  else if (!AADHAAR_PATTERN.test(aadhar_no)) formErrors.aadhar_no = "Aadhar number is not a valid.";
  if (!name) formErrors.name = "Name is required.";
  if (!bank) formErrors.bank = "Bank is required.";
  if (!ac_holder_name) formErrors.ac_holder_name = "Account holder name is required.";
  if (!ac_no) formErrors.ac_no = "Account number is required.";
  if (!ifsc_code) formErrors.ifsc_code = "IFSC Code is required.";
  else if (!IFSC_PATTERN.test(ifsc_code)) formErrors.ifsc_code = "IFSC Code is not valid.";

  if (hasErrors(formErrors)) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      message: "Validation Error occurs.",
      formErrors,
      status: false,
      errors: formErrors.aadhar_no || formErrors.name || formErrors.ac_holder_name || formErrors.bank || formErrors.ac_no || formErrors.ifsc_code,
    });
  }

  const { image, aadhar_image } = req.files ?? {};
  const fileErrors = {};
  if (image) {
    const problem = imageProblem(image, { notImage: "Please Upload Image", tooLarge: "Please upload image smaller than 1MB" });
    if (problem) fileErrors.image = problem;
  }
  if (aadhar_image) {
    const problem = imageProblem(aadhar_image, {
      notImage: "Please Upload Aadhar Image",
      tooLarge: "Please upload Aadhar Image smaller than 1MB",
    });
    if (problem) fileErrors.aadhar_image = problem;
  }
  if (hasErrors(fileErrors)) return rejectForm(res, fileErrors);

  if (image) user.image = await storeUpload(image, "user");
  if (aadhar_image) user.aadhar_image = await storeUpload(aadhar_image, "user");
  user.name = name;
  user.aadhar_no = aadhar_no;
  await user.save();

  await BankDetail.findOneAndUpdate({ user_id: userId }, { user_id: userId, bank, ifsc_code, ac_no, ac_holder_name }, { upsert: true });
  const bankDetail = await BankDetail.findOne({ user_id: userId }).select("-user_id  -createdAt -__v");

  res.status(StatusCodes.OK).json({
    message: "User detail update successfully.",
    data: {
      user: {
        aadhar_image: user.aadhar_image,
        image: user.image,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        wallet_balance: user.wallet_balance,
        aadhar_no: user.aadhar_no,
      },
      bankDetail,
      profileCompleteStatus: true,
    },
    status: true,
  });
};

/** Saves the player's bank account on its own ({ bank, ifsc_code, ac_no, ac_holder_name }): the
 *  withdraw page asks for it when a player has none, without the rest of the profile. */
const saveBankDetails = async (req, res) => {
  const userId = req.user.userId;
  const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const bank = clean(req.body?.bank, 80);
  const ac_holder_name = clean(req.body?.ac_holder_name, 80);
  const ac_no = clean(req.body?.ac_no, 30).replace(/\s/g, "");
  const ifsc_code = clean(req.body?.ifsc_code, 11).toUpperCase();
  const formErrors = {};
  if (!ac_holder_name) formErrors.ac_holder_name = "Account holder name is required.";
  if (!bank) formErrors.bank = "Bank is required.";
  if (!/^\d{6,20}$/.test(ac_no)) formErrors.ac_no = "Account number should be 6 to 20 digits.";
  if (!IFSC_PATTERN.test(ifsc_code)) formErrors.ifsc_code = "IFSC Code is not valid.";
  if (hasErrors(formErrors)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: Object.values(formErrors)[0], formErrors, status: false, errors: Object.values(formErrors)[0] });
  }
  await BankDetail.findOneAndUpdate({ user_id: userId }, { user_id: userId, bank, ifsc_code, ac_no, ac_holder_name }, { upsert: true });
  const bankDetail = await BankDetail.findOne({ user_id: userId }).select("-user_id  -createdAt -__v");
  res.status(StatusCodes.OK).json({ message: "Bank details saved.", data: { bankDetail }, status: true });
};

module.exports = { profile, profileByMobile, updateProfile, saveBankDetails };
