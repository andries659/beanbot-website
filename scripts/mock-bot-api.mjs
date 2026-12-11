// A fake bot API for developing the dashboard without the real bot.
//   npm run mock-bot          (listens on http://localhost:4402)
// Then in .env.local:  BOT_API_URL=http://localhost:4402  BOT_API_KEY=dev-key
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { mockBot } from "../lib/mock-data.mjs";

const PORT = Number(process.env.PORT || 4402);
const KEY = process.env.BOT_API_KEY || "dev-key";

createServer((req, res) => {
  const send = (status, json) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(json ?? { error: "not found" }));
  };
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    // same signature check the real bot API does
    const ts = String(req.headers["x-timestamp"] ?? "");
    const sig = String(req.headers["x-signature"] ?? "");
    const expected = createHmac("sha256", KEY).update(`${req.method}\n${req.url}\n${ts}\n${createHash("sha256").update(raw).digest("hex")}`).digest("hex");
    const fresh = Math.abs(Date.now() / 1000 - Number(ts)) <= 60;
    if (!fresh || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return send(401, { error: "unauthorized" });

    let body;
    try {
      body = raw ? JSON.parse(raw) : undefined;
    } catch {
      return send(400, { error: "bad json" });
    }
    const r = mockBot(req.url, req.method, body);
    send(r.status, r.json);
  });
}).listen(PORT, () => console.log(`Mock bot API on http://localhost:${PORT} (key: ${KEY})`));
