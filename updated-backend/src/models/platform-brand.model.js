const mongoose = require("mongoose");

// The panel's brand as the provider's control panel set it (one document, key
// "brand"); see core/brand.js. Fields left empty fall back to the env defaults.
const PlatformBrandSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, default: "" },
    short_name: { type: String, default: "" },
    theme: { type: String, default: "" },
    layout: { type: String, default: "" },
    primary: { type: String, default: "" },
    // Casino layouts: the client's own colours, { page, primary, … } or { dark: {…}, light: {…} } (core/brand.js).
    colors: { type: mongoose.Schema.Types.Mixed, default: null },
    domain: { type: String, default: "" },
    support: {
      whatsapp: { type: String, default: "" },
      telegram: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
    },
    // Images as { type, data (base64), hash }, served by GET /common/brand/:image.
    logo: { type: mongoose.Schema.Types.Mixed, default: null },
    favicon: { type: mongoose.Schema.Types.Mixed, default: null },
    by: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("PlatformBrand", PlatformBrandSchema);
