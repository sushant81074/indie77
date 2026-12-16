// Checks the encrypted channel (src/core/secure-channel.js) against a running
// API, the same way the player site and admin panel use it, and says where a
// refusal comes from.
//
//   node scripts/check-channel.js [api origin] [player|admin]
//   e.g. node scripts/check-channel.js http://13.207.74.99:5055 admin
//
// Asks for the login (nothing is stored). It logs in, sends sealed requests
// (envelope in a header and in a body) and logs out again. A player login
// ends that player's other sessions, as any login does.
const crypto = require("crypto");
const readline = require("readline");

const origin = (process.argv[2] ?? "http://localhost:5055").replace(/\/+$/, "");
const kind = process.argv[3] === "player" ? "player" : "admin";
const BASE = "/api/v1";

const b64url = (buffer) => Buffer.from(buffer).toString("base64url");
const seal = (key, text, aad) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad));
  return `v1.${b64url(iv)}.${b64url(Buffer.concat([cipher.update(text, "utf8"), cipher.final(), cipher.getAuthTag()]))}`;
};
const open = (key, envelope, aad) => {
  const [, iv, body] = String(envelope).split(".");
  const data = Buffer.from(body, "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(data.subarray(data.length - 16));
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(0, data.length - 16)), decipher.final()]).toString("utf8"));
};

const ask = async () => {
  const rl = readline.createInterface({ input: process.stdin });
  const lines = rl[Symbol.asyncIterator]();
  const question = async (text) => {
    process.stdout.write(text);
    return String((await lines.next()).value ?? "").trim();
  };
  const login = await question(kind === "admin" ? "Admin email: " : "Player mobile: ");
  const password = await question("Password: ");
  rl.close();
  return { login, password };
};

const main = async () => {
  console.log(`API ${origin}, ${kind} login`);
  const { login, password } = await ask();
  const ecdh = crypto.createECDH("prime256v1");
  const clientKey = b64url(ecdh.generateKeys());
  const loginPath = kind === "admin" ? "/admin/login" : "/auth/login-mobile";
  const loginBody = kind === "admin" ? { email: login, password, client_key: clientKey } : { mobile: login, password, client_key: clientKey };
  const sent = Date.now();
  const reply = await fetch(origin + BASE + loginPath, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(loginBody) });
  const res = await reply.json();
  if (!res?.status || !res.sid || !res.server_key) {
    console.log(`Login refused (${reply.status}): ${res?.message ?? JSON.stringify(res)}`);
    process.exit(1);
  }
  const token = res.access_token;
  const tokenSid = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).sid;
  const skew = Number(res.server_time) - (sent + Date.now()) / 2;
  console.log(`Logged in. Channel session ${res.sid}; token's session ${tokenSid} (${tokenSid === res.sid ? "same" : "DIFFERENT"}).`);
  console.log(`Server clock is ${Math.round(skew / 1000)} s ${skew >= 0 ? "ahead of" : "behind"} this computer.`);
  const secret = ecdh.computeSecret(Buffer.from(res.server_key, "base64url"));
  const key = Buffer.from(crypto.hkdfSync("sha256", secret, Buffer.from(res.sid), Buffer.from("logo-channel-v1"), 32));

  // One sealed request; `as` changes what is sealed without changing what is sent.
  const call = async (method, path, { inBody = method !== "GET" && method !== "DELETE", as = {} } = {}) => {
    const n = crypto.randomBytes(18).toString("base64url");
    const message = { t: Date.now() + skew, n, m: as.method ?? method, p: as.path ?? BASE + path, b: { body: inBody ? {} : null, query: {} } };
    const envelope = seal(key, JSON.stringify(message), method);
    const headers = { Authorization: `Bearer ${token}` };
    if (inBody) headers["Content-Type"] = "application/json";
    else headers["x-enc"] = envelope;
    const answer = await fetch(origin + BASE + path, { method, headers, body: inBody ? JSON.stringify({ enc: envelope }) : undefined });
    const data = await answer.json().catch(() => null);
    let body = data;
    let opened = "plain";
    if (data?.enc) {
      try {
        body = open(key, data.enc, n);
        opened = "sealed, opened fine";
      } catch {
        opened = "sealed, could NOT be opened";
      }
    }
    return { status: answer.status, opened, message: body?.message ?? body?.code ?? "" };
  };

  const show = (label, r) => console.log(`${r.status < 400 ? "PASS" : "FAIL"}  ${label}: ${r.status} ${r.opened}${r.message ? ` (${r.message})` : ""}`);
  const read = kind === "admin" ? "/admin/fetch-dashboard-count" : "/user/profile";
  show(`GET ${read}, envelope in the x-enc header`, await call("GET", read));
  show(`GET ${read}, sealed without the ${BASE} prefix`, await call("GET", read, { as: { path: read } }));
  show(`GET ${read}, sealed with a trailing slash`, await call("GET", read, { as: { path: `${BASE}${read}/` } }));
  if (kind === "admin") show("POST /admin/log-out, envelope in the body", await call("POST", "/admin/log-out"));
  else show("DELETE /auth/logout, envelope in the x-enc header", await call("DELETE", "/auth/logout"));
  console.log(`
How to read it:
- First line PASS: the channel works from this computer; a browser that still fails is sending something different.
- First line FAIL but a "sealed without/with" line PASS: the server sees a different path than the browser seals.
- Header (GET) lines FAIL but the body (POST) line PASS: something on the way changes the x-enc header.
- Every line FAIL and replies cannot be opened: this server derives a different key (it runs other code).`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
