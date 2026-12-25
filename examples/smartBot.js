const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  login,
  HealthMonitor,
  EventGuardMiddleware,
  loadCommandPlugins,
  buildConfig,
  loadEncryptedAppState
} = require("../index");

async function main() {
  const encPath = process.env.APPSTATE_ENC_PATH;
  const encKey = process.env.SESSION_ENC_KEY;
  let appStatePath = process.env.APPSTATE_PATH || path.join(__dirname, "..", "appstate.json");
  let tempStateFile = null;

  if (encPath && encKey && fs.existsSync(encPath)) {
    const keys = encKey.split(",").map((s) => s.trim()).filter(Boolean);
    const decrypted = loadEncryptedAppState(encPath, keys);
    tempStateFile = path.join(os.tmpdir(), `citti-runtime-${process.pid}.json`);
    fs.writeFileSync(tempStateFile, JSON.stringify(decrypted), { mode: 0o600 });
    appStatePath = tempStateFile;
  }
  const cfg = buildConfig();

  const api = await login(appStatePath, {
    minDelayMs: cfg.safety.minDelayMs,
    maxDelayMs: cfg.safety.maxDelayMs,
    sendMinGapMs: cfg.safety.sendMinGapMs,
    sendJitterMs: cfg.safety.sendJitterMs,
    maxRetries: cfg.safety.maxRetries,
    cacheTtlMs: cfg.safety.cacheTtlMs,
    userAgent: cfg.transport.userAgent,
    proxy: cfg.transport.proxy
  });

  const health = new HealthMonitor();
  const guard = new EventGuardMiddleware({
    dedupeWindowMs: cfg.safety.dedupeWindowMs,
    ignoredThreads: cfg.ignoredThreads
  });

  const router = api.createRouter({
    prefix: cfg.prefix,
    owners: cfg.owners.length ? cfg.owners : [api.getUserID()],
    admins: cfg.admins,
    defaultCooldownMs: cfg.safety.defaultCooldownMs,
    maxGlobalPerMinute: cfg.safety.maxGlobalPerMinute,
    health
  });

  const loaded = loadCommandPlugins(path.join(__dirname, "..", "commands"), router);
  console.log("[Citti-fca] Plugins loaded:", loaded.loaded, "Skipped:", loaded.skipped.length);
  console.log("[Citti-fca] SmartBot active as:", api.getUserID());

  const listener = api.listenMqtt(async (err, event) => {
    if (err) {
      health.recordError(err, false);
      return;
    }
    if (!guard.shouldProcess(event, api.getUserID())) return;
    await router.handle(api, event, { guard });
  });

  process.on("SIGINT", () => {
    console.log("\n[Citti-fca] Graceful shutdown...");
    listener.stop();
    if (tempStateFile && fs.existsSync(tempStateFile)) {
      try { fs.unlinkSync(tempStateFile); } catch {}
    }
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[Citti-fca] Boot failed:", err.message || err);
  process.exit(1);
});
