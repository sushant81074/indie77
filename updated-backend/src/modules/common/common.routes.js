const express = require("express");
const { StatusCodes } = require("http-status-codes");

const brand = require("../../core/brand");
const site = require("../../core/site");
const { randomPlayers } = require("../../services/showcase.service");

const router = express.Router();

router.get("/fetch-random-player", (req, res) => {
  res.status(StatusCodes.OK).json({ status: true, message: "Player Fetched Successfully! ", data: randomPlayers() });
});

// The site's brand (core/brand.js): read by the sites and the admin panel at start.
router.get("/brand", async (req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json({ status: true, data: await brand.publicBrand() });
});

// The notice, the lobby order and whether players may sign up (core/site.js), read at start.
router.get("/site", async (req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json({ status: true, data: await site.publicSite() });
});

// The logo or favicon. Versioned URLs (?v=hash), so they can be cached for good.
router.get("/brand/:image", async (req, res) => {
  const found = await brand.image(req.params.image);
  if (!found) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "No such image." });
  res.set({
    "Content-Type": found.type,
    "Cache-Control": req.query.v === found.hash ? "public, max-age=31536000, immutable" : "no-cache",
    "X-Content-Type-Options": "nosniff",
    // An SVG opened on its own must not run anything.
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(found.buffer);
});

module.exports = router;
