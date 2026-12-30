const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "sifat";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "records.json");

if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error("Set ADMIN_PASSWORD to a strong value of at least 12 characters.");
  process.exit(1);
}
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error("Set SESSION_SECRET to a random value of at least 32 characters.");
  process.exit(1);
}
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", { mode: 0o600 });

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: {
  directives: {
    defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
    scriptSrc: ["'self'"], imgSrc: ["'self'", "data:"], connectSrc: ["'self'"]
  }
}}));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const safeEqual = (a, b) => {
  const aa = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
};
const sign = value => crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("hex");
function setSession(res) {
  const payload = Buffer.from(JSON.stringify({ u: ADMIN_USERNAME, exp: Date.now() + 12*60*60*1000 })).toString("base64url");
  res.cookie("sg_session", payload + "." + sign(payload), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", maxAge: 12*60*60*1000, path: "/"
  });
}
function isAuthed(req, res, next) {
  const token = req.cookiesToken || (req.headers.cookie || "").split("; ").find(x => x.startsWith("sg_session="))?.slice(11);
  if (!token) return res.status(401).json({ error: "Login required" });
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sign(payload), sig)) return res.status(401).json({ error: "Login required" });
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (data.u !== ADMIN_USERNAME || data.exp < Date.now()) throw new Error("expired");
    req.user = data.u; next();
  } catch { res.status(401).json({ error: "Login required" }); }
}
function checkOrigin(req, res, next) {
  const origin = req.get("origin");
  if (origin && origin !== `${req.protocol}://${req.get("host")}`) return res.status(403).json({error:"Invalid origin"});
  next();
}
function readRecords() { try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch { return []; } }
function writeRecords(rows) { fs.writeFileSync(DATA_FILE, JSON.stringify(rows, null, 2), { mode: 0o600 }); }

app.post("/api/login", loginLimiter, checkOrigin, (req, res) => {
  const { username, password } = req.body || {};
  if (safeEqual(username || "", ADMIN_USERNAME) && safeEqual(password || "", ADMIN_PASSWORD)) {
    setSession(res); return res.json({ ok: true });
  }
  res.status(401).json({ error: "Username or password is incorrect" });
});
app.post("/api/logout", checkOrigin, (req, res) => {
  res.clearCookie("sg_session", { httpOnly:true, sameSite:"strict", secure:process.env.NODE_ENV==="production", path:"/" });
  res.json({ ok:true });
});
app.get("/api/me", isAuthed, (req,res) => res.json({ username:req.user }));
app.get("/api/records", isAuthed, (req,res) => res.json(readRecords()));
app.post("/api/records", isAuthed, checkOrigin, (req,res) => {
  const { label, uid, notes } = req.body || {};
  if (![label,uid,notes].every(x => typeof x === "string") || !label.trim() || !uid.trim() || label.length>60 || uid.length>100 || notes.length>500) {
    return res.status(400).json({error:"Enter a label and UID; keep notes under 500 characters."});
  }
  const rows = readRecords();
  const row = { id:crypto.randomUUID(), label:label.trim(), uid:uid.trim(), notes:notes.trim(), createdAt:new Date().toISOString() };
  rows.unshift(row); writeRecords(rows); res.status(201).json(row);
});
app.delete("/api/records/:id", isAuthed, checkOrigin, (req,res) => {
  const rows = readRecords(); const next = rows.filter(x => x.id !== req.params.id);
  if (next.length === rows.length) return res.status(404).json({error:"Record not found"});
  writeRecords(next); res.json({ok:true});
});
app.get("*", (req,res) => res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`SIFAT GLORY listening on ${PORT}`));