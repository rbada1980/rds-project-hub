// ═══════════════════════════════════════════════════════════════
//  RDS Hub — LAN gate proxy (runs on the offline server PC)
//  Staff PCs must set browser proxy = <server IP>:3128 to reach the
//  offline site. Without the proxy the site is not reachable.
//  Only tunnels to the local RDS server (8443). Everything else (the
//  internet, the online website) is refused.
// ═══════════════════════════════════════════════════════════════
const http = require("http");
const net  = require("net");

const LISTEN_PORT = 3128;
const TARGET_HOST = "127.0.0.1";
const TARGET_PORT = 8443;
const ALLOWED_HOSTS = new Set(["192.168.0.159", "localhost", "127.0.0.1"]);

const server = http.createServer((req, res) => {
  res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Only the RDS offline site (https://192.168.0.159:8443) is allowed through this proxy.");
});

server.on("connect", (req, clientSocket, head) => {
  const [host, port] = String(req.url || "").split(":");
  if (!ALLOWED_HOSTS.has(host) || String(port) !== String(TARGET_PORT)) {
    clientSocket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }
  const upstream = net.connect(TARGET_PORT, TARGET_HOST, () => {
    clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    if (head && head.length) upstream.write(head);
    upstream.pipe(clientSocket);
    clientSocket.pipe(upstream);
  });
  upstream.on("error", () => clientSocket.destroy());
  clientSocket.on("error", () => upstream.destroy());
});

server.on("clientError", (err, socket) => { try { socket.destroy(); } catch {} });

server.listen(LISTEN_PORT, "0.0.0.0", () => {
  console.log("RDS LAN gate proxy listening on :" + LISTEN_PORT + " -> " + TARGET_HOST + ":" + TARGET_PORT);
});
