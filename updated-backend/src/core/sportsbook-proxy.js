const net = require("net");

const config = require("../config/env");
const sportsbook = require("./sportsbook");

// The apps open the sportsbook's WebSocket on this API's own address
// (SPORTSBOOK_URL={origin}), so one open port and one address serve both — an
// Android app that reaches the API as http://host:5055 needs nothing else
// reachable. This forwards those connections, byte for byte, to the service.
//
// Only WebSocket upgrades under the socket path are forwarded; the sportsbook's
// other routes are never exposed here. A deployment with its own public
// address for the sportsbook sets SPORTSBOOK_URL to it and this does nothing.

const SERVICE_PATH = "/socket.io";

/** True when apps are told to reach the sportsbook socket through this API. */
const fronted = () => sportsbook.enabled() && String(config.sportsbook.url ?? "").includes("{origin}");

const attach = (server) => {
  if (!fronted()) return;
  const prefix = config.sportsbook.socketPath.replace(/\/+$/, "");
  const target = new URL(config.sportsbook.internalUrl);
  const port = Number(target.port) || (target.protocol === "https:" ? 443 : 80);

  server.on("upgrade", (req, socket, head) => {
    if (!req.url.startsWith(`${prefix}/`)) return; // not ours: this API's own sockets handle it
    const upstream = net.connect(port, target.hostname);
    const close = () => {
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", close);
    socket.on("error", close);
    upstream.on("close", () => socket.destroy());
    socket.on("close", () => upstream.destroy());
    upstream.on("connect", () => {
      // The request as it came, under the service's own path, plus where it came from.
      const lines = [`${req.method} ${SERVICE_PATH}${req.url.slice(prefix.length)} HTTP/1.1`];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        if (req.rawHeaders[i].toLowerCase() !== "x-forwarded-for") lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      }
      const forwarded = [req.headers["x-forwarded-for"], req.socket.remoteAddress].filter(Boolean).join(", ");
      lines.push(`X-Forwarded-For: ${forwarded}`);
      upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
      if (head?.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
  });
  console.log(`Sportsbook socket is served at ${prefix}/ (forwarded to ${target.host})`);
};

module.exports = { attach, fronted };
