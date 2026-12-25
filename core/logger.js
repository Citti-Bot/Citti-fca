function redactText(input) {
  let text = typeof input === "string" ? input : JSON.stringify(input);
  if (!text) return "";

  text = text
    .replace(/\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[REDACTED_PAT]")
    .replace(/(cookie|set-cookie|authorization|fb_dtsg|jazoest|xs|c_user|datr|sb)\s*[:=]\s*["']?[^,\s;&"'}]+/gi, "$1=[REDACTED]")
    .replace(/("?(?:cookie|cookies|appstate|fb_dtsg|xs|c_user|token|secret)"?\s*:\s*)("[^"]*"|\[[^\]]*\]|\{[^}]*\})/gi, '$1"[REDACTED]"');

  return text;
}

class GuardedLogger {
  constructor({ level = "info", json = false, sink = null } = {}) {
    this.levels = { debug: 10, info: 20, warn: 30, error: 40, risk: 50 };
    this.minLevel = this.levels[level] || this.levels.info;
    this.json = Boolean(json);
    this.sink = typeof sink === "function" ? sink : null;
  }

  _write(level, msg, meta) {
    const score = this.levels[level] || 20;
    if (score < this.minLevel) return;

    const safeMsg = redactText(msg);
    const safeMeta = meta === undefined ? undefined : redactText(meta);
    const ts = new Date().toISOString();

    const line = this.json
      ? JSON.stringify({ ts, level, msg: safeMsg, meta: safeMeta })
      : `[${ts}] [${level.toUpperCase()}] ${safeMsg}${safeMeta ? ` | ${safeMeta}` : ""}`;

    if (this.sink) {
      this.sink(line, { ts, level, msg: safeMsg, meta: safeMeta });
      return;
    }

    if (level === "error" || level === "risk") {
      console.error(line);
    } else if (level === "warn") {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  debug(msg, meta) { this._write("debug", msg, meta); }
  info(msg, meta) { this._write("info", msg, meta); }
  warn(msg, meta) { this._write("warn", msg, meta); }
  error(msg, meta) { this._write("error", msg, meta); }
  risk(msg, meta) { this._write("risk", msg, meta); }
}

module.exports = { GuardedLogger, redactText };
