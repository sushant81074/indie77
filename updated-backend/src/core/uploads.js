const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const config = require("../config/env");

const MAX_IMAGE_BYTES = 1024 * 1024;

// Uploaded images live in S3 when a bucket is set (config.uploads), so they never fill the
// server's disk; otherwise (development, tests) in public/uploads on this server.
//
//   S3:    key "<prefix>/<folder>/<time>_<random>[_tag].<ext>", returned as the full public URL
//          (UPLOADS_PUBLIC_URL, e.g. the CloudFront address). The random part makes links unguessable.
//   disk:  "uploads/<folder>/<name>", served by the API from public/.
//
// Every place that shows an image takes either form (a full https URL is used as it is).

let client = null;
const s3 = () => {
  if (!client) {
    const { S3Client } = require("@aws-sdk/client-s3");
    client = new S3Client({ region: config.uploads.s3Region });
  }
  return client;
};
/** Tests swap in a stand-in client ({ send(command) }). */
const setS3Client = (stub) => {
  client = stub;
};

const useS3 = () => Boolean(config.uploads.s3Bucket && config.uploads.publicUrl);

// Keeps only a safe base name: no directories, no unusual characters.
const safeName = (name) => path.basename(String(name ?? "file")).replace(/[^A-Za-z0-9._-]/g, "_");
const extensionOf = (name, mimetype) => {
  const fromName = path.extname(String(name ?? "")).slice(1).toLowerCase();
  if (/^[a-z0-9]{1,5}$/.test(fromName)) return fromName;
  const fromType = String(mimetype ?? "").split("/")[1]?.replace(/\+xml$/, "");
  return /^[a-z0-9]{1,5}$/.test(fromType ?? "") ? fromType : "bin";
};

const putObject = async (key, body, contentType) => {
  const { PutObjectCommand } = require("@aws-sdk/client-s3");
  await s3().send(
    new PutObjectCommand({
      Bucket: config.uploads.s3Bucket,
      Key: key,
      Body: body,
      ContentType: contentType || "application/octet-stream",
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return `${config.uploads.publicUrl}/${key}`;
};

const fileBody = async (file) => file.data?.length ? file.data : fs.promises.readFile(file.tempFilePath);

/**
 * Stores an uploaded file (express-fileupload) under <folder> and returns where it is shown from:
 * the full S3 URL, or "uploads/<folder>/<name>" on this server.
 */
const storeUpload = async (file, folder, { tag } = {}) => {
  if (useS3()) {
    const name = `${Date.now()}_${crypto.randomBytes(8).toString("hex")}${tag ? `_${tag}` : ""}.${extensionOf(file.name, file.mimetype)}`;
    return putObject(`${config.uploads.s3Prefix}/${folder}/${name}`, await fileBody(file), file.mimetype);
  }
  const directory = path.join(config.publicDir, "uploads", folder);
  fs.mkdirSync(directory, { recursive: true });
  const fileName = `${Date.now()}_${tag ? `${tag}_` : ""}${safeName(file.name)}`;
  await file.mv(path.join(directory, fileName));
  return `uploads/${folder}/${fileName}`;
};

/**
 * Stores bytes the server made itself (e.g. a generated avatar) as <folder>/<name>, replacing any
 * file of that name. Returns the full S3 URL, or "/uploads/<folder>/<name>" on this server.
 */
const storeBuffer = async (buffer, folder, name, contentType) => {
  const fileName = safeName(name);
  if (useS3()) return putObject(`${config.uploads.s3Prefix}/${folder}/${fileName}`, buffer, contentType);
  const directory = path.join(config.publicDir, "uploads", folder);
  fs.mkdirSync(directory, { recursive: true });
  await fs.promises.writeFile(path.join(directory, fileName), buffer);
  return `/uploads/${folder}/${fileName}`;
};

/**
 * Deletes a stored file given where it is shown from (an S3 URL, a server "uploads/..." path or a
 * full link to one). Unknown or missing files are ignored. Returns true when something was removed.
 */
const removeUpload = async (location) => {
  if (!location) return false;
  const value = String(location);
  const base = config.uploads.publicUrl;
  if (base && value.startsWith(`${base}/`) && config.uploads.s3Bucket) {
    const { DeleteObjectCommand } = require("@aws-sdk/client-s3");
    await s3().send(new DeleteObjectCommand({ Bucket: config.uploads.s3Bucket, Key: value.slice(base.length + 1) }));
    return true;
  }
  const match = value.match(/(?:^|\/)(uploads\/[^?#]+)$/);
  if (!match || match[1].includes("..")) return false;
  try {
    await fs.promises.unlink(path.join(config.publicDir, match[1]));
    return true;
  } catch {
    return false;
  }
};

// Problem with an uploaded image, or null if it is acceptable.
const imageProblem = (file, { missing = "No File Uploaded", notImage = "Please upload an image.", tooLarge = "Please upload an image smaller than 1MB.", maxBytes = MAX_IMAGE_BYTES } = {}) => {
  if (!file) return missing;
  if (!file.mimetype?.startsWith("image")) return notImage;
  if (file.size > maxBytes) return tooLarge;
  return null;
};

module.exports = { storeUpload, storeBuffer, removeUpload, imageProblem, setS3Client, useS3, MAX_IMAGE_BYTES };
