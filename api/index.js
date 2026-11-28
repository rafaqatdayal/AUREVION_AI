require("dotenv").config();
const express = require("express");
const path = require("path");
const crypto = require("crypto");

const app = express();

// Parse JSON safely with payload size limit
app.use(express.json({ limit: "2mb" }));

// Security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Serve static assets when running locally (Vercel serves /public automatically via CDN)
app.use(express.static(path.join(__dirname, "..", "public")));

// Runtime settings (in-memory for active serverless instance)
let settings = {
  toolsEnabled: true,
  announcement: "",
  instructions:
    "You are AUREVION AI, a helpful, intelligent, and versatile AI assistant. Answer clearly, accurately, and thoughtfully. Support English, Urdu, and Roman Urdu seamlessly.",
};

// Simple in-memory rate limiter per IP (protects API key from spam/abuse)
const rateMap = new Map();
function rateLimit(req, res, next) {
  const ip = (
    req.headers["x-forwarded-for"] ||
    req.socket.remoteAddress ||
    "unknown"
  )
    .split(",")[0]
    .trim();
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute
  const maxReq = 30; // 30 requests per minute per IP
  const entry = rateMap.get(ip) || { count: 0, start: now };
  if (now - entry.start > windowMs) {
    entry.count = 1;
    entry.start = now;
  } else {
    entry.count += 1;
  }
  rateMap.set(ip, entry);
  if (entry.count > maxReq) {
    return res
      .status(429)
      .json({
        error: "Too many requests. Please wait a moment and try again.",
      });
  }
  next();
}

// Stateless HMAC-signed token helpers (works reliably across Vercel serverless invocations!)
function getSigningSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.OWNER_PASSWORD ||
    "fallback-dev-secret-change-me"
  );
}

function createSignedToken() {
  const payload = JSON.stringify({
    role: "owner",
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  });
  const encoded = Buffer.from(payload).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return false;
  const [encoded, sig] = token.split(".");
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return false;
  }
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return (
      data.role === "owner" &&
      typeof data.exp === "number" &&
      Date.now() < data.exp
    );
  } catch {
    return false;
  }
}

// Safe timing-safe password comparison
function safeCompare(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Public health & status check (never leaks API keys!)
app.get("/api/status", (req, res) => {
  const configured = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
  res.json({
    name: "AUREVION AI",
    configured,
    model: configured ? process.env.AI_MODEL : null,
    toolsEnabled: settings.toolsEnabled,
    announcement: settings.announcement || "",
  });
});

// Main AI Chat endpoint
app.post("/api/chat", rateLimit, async (req, res) => {
  if (!settings.toolsEnabled) {
    return res
      .status(503)
      .json({
        error: "AUREVION AI is temporarily paused by the administrator.",
      });
  }

  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  // Normalize base URL: remove trailing slashes cleanly
  const baseUrl = (
    process.env.AI_BASE_URL || "https://api.openai.com/v1"
  ).replace(/\/+$/, "");

  if (!apiKey || !model) {
    return res.status(503).json({
      error:
        "AI service is not configured on the server. Set AI_API_KEY and AI_MODEL in your environment variables.",
    });
  }

  const { messages, mode = "quick" } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  // Sanitize incoming conversation history
  const cleanMessages = messages
    .slice(-30)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    )
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 16000),
    }));

  if (cleanMessages.length === 0) {
    return res.status(400).json({ error: "No valid messages provided." });
  }

  const modeGuidance =
    {
      quick:
        "Response mode: Quick & concise. Give a clear, direct, and well-structured answer.",
      detailed:
        "Response mode: Detailed & comprehensive. Provide thorough explanations, examples, and structured headings.",
      step: "Response mode: Step-by-step. Break down the reasoning and solution into clear numbered steps.",
    }[mode] || "Response mode: Quick & concise.";

  const systemPrompt = `${settings.instructions}\n\n${modeGuidance}\nFormat responses cleanly using Markdown (headings, bullet points, bold text, and fenced code blocks with language tags when showing code).`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000); // 55s timeout safe for Vercel

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...cleanMessages],
        temperature: mode === "step" ? 0.4 : 0.7,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const providerMsg =
        data?.error?.message ||
        `AI provider returned status ${response.status}`;
      return res
        .status(
          response.status >= 400 && response.status < 600
            ? response.status
            : 502
        )
        .json({
          error: providerMsg,
        });
    }

    const answer = data?.choices?.[0]?.message?.content;
    if (!answer) {
      return res
        .status(502)
        .json({ error: "The AI provider returned an empty response." });
    }

    res.json({ answer });
  } catch (err) {
    if (err.name === "AbortError") {
      return res
        .status(504)
        .json({
          error: "The AI request timed out. Please try a shorter prompt.",
        });
    }
    res
      .status(500)
      .json({
        error:
          "Failed to reach AI provider. Verify AI_BASE_URL and network settings.",
      });
  }
});

// Owner Login
app.post("/api/admin/login", rateLimit, (req, res) => {
  const ownerPass = process.env.OWNER_PASSWORD;
  if (!ownerPass) {
    return res
      .status(503)
      .json({
        error: "OWNER_PASSWORD is not configured in environment variables.",
      });
  }
  const { password } = req.body || {};
  if (!safeCompare(password, ownerPass)) {
    return res.status(401).json({ error: "Incorrect owner password." });
  }
  const token = createSignedToken();
  res.json({ token });
});

// Auth Middleware
function requireOwner(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!verifySignedToken(token)) {
    return res
      .status(401)
      .json({
        error: "Invalid or expired owner session. Please sign in again.",
      });
  }
  next();
}

app.get("/api/admin/settings", requireOwner, (req, res) => {
  res.json(settings);
});

app.put("/api/admin/settings", requireOwner, (req, res) => {
  const { toolsEnabled, announcement, instructions } = req.body || {};
  if (typeof toolsEnabled === "boolean") settings.toolsEnabled = toolsEnabled;
  if (typeof announcement === "string")
    settings.announcement = announcement.slice(0, 500);
  if (typeof instructions === "string" && instructions.trim()) {
    settings.instructions = instructions.slice(0, 4000);
  }
  res.json({ ok: true, settings });
});

app.post("/api/admin/logout", requireOwner, (req, res) => {
  res.json({ ok: true });
});

// Fallback for local Express SPA routing
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

module.exports = app;
