import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";
import { orchestrate } from "./orchestrator.js";
import { transcribeAudio } from "./openai.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 8787);
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: "5mb" }));

// SSE clients registry
const clients = new Map(); // threadId -> Response

function sseSend(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function registerSSE(threadId, res) {
  clients.set(threadId, res);
  const heartbeat = setInterval(() => {
    try {
      sseSend(res, "heartbeat", { t: Date.now() });
    } catch {
      // ignore
    }
  }, 25000);
  res.on("close", () => {
    clearInterval(heartbeat);
    clients.delete(threadId);
  });
}

function emitEvent(threadId, type, payload) {
  const res = clients.get(threadId);
  if (res) sseSend(res, type, payload);
}

app.post("/api/session", (req, res) => {
  const threadId = uuidv4();
  res.json({ threadId });
});

app.get("/api/events/:threadId", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  registerSSE(req.params.threadId, res);
  sseSend(res, "ready", { ok: true });
});

app.post("/api/submit", async (req, res) => {
  const { threadId, text, level } = req.body || {};
  if (!threadId || !text) return res.status(400).json({ error: "threadId and text required" });
  res.json({ ok: true });
  // Fire and forget orchestration
  (async () => {
    try {
  await orchestrate({ threadId, text, level, onEmit: (type, payload) => emitEvent(threadId, type, payload) });
    } catch (err) {
      emitEvent(threadId, "final", { status: "error", error: err.message });
    }
  })();
});

// Audio transcription
const upload = multer({ storage: multer.memoryStorage() });
app.post("/api/transcribe", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Missing audio file" });
  if (!process.env.OPENAI_API_KEY) return res.status(400).json({ error: "Missing OPENAI_API_KEY" });
    const tmpDir = path.join(process.cwd(), "tmp");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    const ext = ".webm"; // frontend uses webm by default
    const tmpPath = path.join(tmpDir, `${uuidv4()}${ext}`);
    await fs.promises.writeFile(tmpPath, req.file.buffer);
    const text = await transcribeAudio(tmpPath);
    await fs.promises.unlink(tmpPath).catch(() => {});
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

// ---- Static frontend (single-host) ----
// Serve the built React app from client/dist so frontend and backend share the same origin/port
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDist = path.resolve(__dirname, "../../client/dist");

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // SPA fallback: for any non-API GET, serve index.html
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    const indexPath = path.join(clientDist, "index.html");
    if (fs.existsSync(indexPath)) return res.sendFile(indexPath);
    return res.status(404).send("index.html not found. Build the client first.");
  });
} else {
  console.warn(`[server] client/dist not found at ${clientDist}. The frontend won't be served. Run the client build.`);
}

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
