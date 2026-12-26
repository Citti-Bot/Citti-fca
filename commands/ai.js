const { redactText } = require("../core/logger");

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const MAX_TURNS = 8;
const threadMemory = new Map();

function pushTurn(threadID, role, text) {
  const key = String(threadID || "default");
  const history = threadMemory.get(key) || [];
  history.push({ role, parts: [{ text: String(text).slice(0, 1000) }] });
  while (history.length > MAX_TURNS * 2) history.shift();
  threadMemory.set(key, history);
  return history;
}

async function askGemini(contents, { timeoutMs = 15000 } = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(DEFAULT_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ contents })
    });

    if (!res.ok) {
      throw new Error(`GEMINI_HTTP_${res.status}`);
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text)
        .filter(Boolean)
        .join("\n")
        .trim() || "";

    return redactText(text);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = [
  {
    name: "ai",
    aliases: ["ask", "gemini"],
    role: "user",
    cooldownMs: 8000,
    description: "Ask Gemini with per-thread conversation memory, timeout protection, and redaction.",
    run: async ({ event, args, reply, health }) => {
      const raw = args.join(" ").trim();
      if (!raw) {
        await reply("Usage: !ai <question> | !ai reset");
        return;
      }

      const threadKey = String(event?.threadID || "default");
      if (raw.toLowerCase() === "reset") {
        threadMemory.delete(threadKey);
        await reply("AI conversation memory cleared for this thread.");
        return;
      }

      const prompt = raw.slice(0, 1200);
      const history = pushTurn(threadKey, "user", prompt);

      try {
        const answer = await askGemini(history);
        if (!answer) {
          await reply("No response generated.");
          return;
        }
        pushTurn(threadKey, "model", answer);
        await reply(answer.slice(0, 1800));
      } catch (err) {
        health?.recordError(err, false);
        if (err && err.message === "GEMINI_API_KEY_MISSING") {
          await reply("AI command is not configured (missing GEMINI_API_KEY).");
          return;
        }
        await reply("AI request failed safely. Try again shortly.");
      }
    }
  }
];
