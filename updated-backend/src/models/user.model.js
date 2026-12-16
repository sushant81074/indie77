const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: null,
    },
    email: {
      type: String,
      unique: false,
      required: [false, "Please provide email"],
    },
    mobile: {
      type: String,
      unique: true,
      required: [true, "Please provide a mobile number."],
      validate: {
        validator: function (v) {
          return /^[3-9]\d{9}$/.test(v);
        },
        message: (props) => `${props.value} is not a valid phone number!.`,
      },
      minlength: [10, "Mobile must have 10 digits only."],
      maxlength: [10, "Mobile must have 10 digits only."],
    },
    dial_code: {
      type: String,
      required: [true, "Please provide a dial code."],
      validate: {
        validator: function (v) {
          return /^\+\d+$/.test(v);
        },
        message: (props) => `${props.value} is not a valid dial code!`,
      },
    },
    otp: {
      type: String,
      minlength: 6,
      maxlength: 6,
    },
    otp_expire: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ["user"],
      default: "user",
    },
    verificationToken: String,
    isVerified: {
      type: Boolean,
      default: false,
    },
    wallet_balance: {
      type: Number,
      default: 0,
    },
    verified: Date,
    aadhar_no: {
      type: String,
      default: null,
    },
    aadhar_image: {
      type: String,
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
    password: {
      type: String,
      required: [true, "Please provide password"],
      minlength: 6,
    },
    passwordToken: {
      type: String,
    },
    passwordTokenExpirationDate: {
      type: Date,
    },
    referral_code: {
      type: String,
      unique: true,
      required: [true, "Please provide referral code"],
    },
    referred_by: {
      type: String,
      default: null,
    },
    // The admin who made this account in the panel (an agent, manager, admin or owner), or null
    // when the player signed up themselves. A manager's own players (no agent) are found by it.
    added_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
      index: true,
    },
    // The agent (an admin with role "agent") whose player this is: signed up
    // with the agent's code, added by the agent, or assigned by a manager.
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
      index: true,
    },
    bonus_wallet_balance: {
      type: Number,
      default: 0,
    },
    status: {
      type: Boolean,
      default: true,
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    is_deleted: {
      type: Boolean,
      default: false,
    },
    // The one signed-in session (secure channel id); a newer login replaces it.
    active_session: {
      type: String,
      default: null,
    },
    // Set while an admin has banned the player (`status` is then false).
    // `until` null means permanent; a lapsed ban is lifted at the next login.
    ban: {
      type: new mongoose.Schema(
        {
          reason: { type: String, required: true },
          until: { type: Date, default: null },
          at: { type: Date, required: true },
          by: { type: mongoose.Types.ObjectId, ref: "Admin", default: null },
          // "admin" (the panel's admins) or "platform" (the provider: its bans and its blocklist).
          source: { type: String, enum: ["admin", "platform"], default: "admin" },
          // Set by the provider's blocklist (lifted again when the entry is removed).
          blocklist: { type: Boolean, default: false },
          // A blocklist ban that took over an earlier ban keeps that ban here,
          // and puts it back (if it hasn't run out) when the entry is removed.
          prior: { type: mongoose.Schema.Types.Mixed, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

UserSchema.pre("save", async function () {
  if (this.isModified("password")) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

async function hashPassword(next) {
  const update = this.getUpdate();

  if (update && update.password) {
    const salt = await bcrypt.genSalt(10);
    update.password = await bcrypt.hash(update.password, salt);
    this.setUpdate(update);
  }
  next();
}

UserSchema.pre("findOneAndUpdate", hashPassword);
UserSchema.pre("updateOne", hashPassword);
UserSchema.pre("updateMany", hashPassword);
UserSchema.pre("update", hashPassword);

UserSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// The provider's player feed reads players in the order they last changed (/platform/players).
UserSchema.index({ updatedAt: 1, _id: 1 });
// Case-blind email lookups (the provider's blocklist matches emails this way).
UserSchema.index({ email: 1 }, { collation: { locale: "en", strength: 2 }, name: "email_caseless" });

module.exports = mongoose.model("User", UserSchema);
