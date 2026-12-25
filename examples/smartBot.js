const path = require("path");
const { login, HealthMonitor } = require("../index");

async function main() {
  const appStatePath = process.env.APPSTATE_PATH || path.join(__dirname, "..", "appstate.json");
  const ownerID = process.env.OWNER_ID || "";

  const api = await login(appStatePath, {
    minDelayMs: 1500,
    maxDelayMs: 3200,
    sendMinGapMs: 2500,
    sendJitterMs: 2000
  });

  const health = new HealthMonitor();
  const router = api.createRouter({
    prefix: "!",
    owners: ownerID ? [ownerID] : [api.getUserID()],
    defaultCooldownMs: 4000,
    maxGlobalPerMinute: 25,
    health
  });

  router
    .register({
      name: "ping",
      aliases: ["p"],
      role: "user",
      description: "Check bot response safely.",
      run: async ({ reply }) => reply("Pong! Citti-fca Guarded Engine online.")
    })
    .register({
      name: "help",
      aliases: ["menu", "cmd"],
      role: "user",
      description: "List available commands.",
      run: async ({ reply }) => {
        const list = Array.from(router.commands.values())
          .map((c) => `${router.prefix}${c.name} [${c.role}] - ${c.description}`)
          .join("\n");
        await reply(`Citti-fca Commands:\n${list}`);
      }
    })
    .register({
      name: "status",
      aliases: ["health", "stat"],
      role: "admin",
      description: "Show safety & runtime diagnostics.",
      run: async ({ reply }) => {
        const snap = health.snapshot({
          queuePausedUntil: api.queue.pausedUntil,
          registeredCommands: router.commands.size
        });
        await reply(
          `Uptime: ${snap.uptimeSec}s\nQueue Paused: ${snap.queuePaused}\n` +
          `Msgs In/Out: ${snap.messagesReceived}/${snap.messagesSent}\n` +
          `Cmds OK/Err: ${snap.commandsExecuted}/${snap.commandErrors}\n` +
          `Risk Events: ${snap.riskEvents}`
        );
      }
    })
    .register({
      name: "pause",
      role: "owner",
      description: "Pause outbound send queue for safety (minutes).",
      run: async ({ args, reply }) => {
        const mins = Math.max(1, Math.min(60, Number(args[0]) || 5));
        api.pauseQueue(mins * 60 * 1000);
        await reply(`Outbound queue paused for ${mins} minute(s).`);
      }
    });

  console.log("[Citti-fca] SmartBot active as:", api.getUserID());

  const listener = api.listenMqtt(async (err, event) => {
    if (err) {
      health.recordError(err, false);
      return;
    }
    await router.handle(api, event);
  });

  process.on("SIGINT", () => {
    console.log("\n[Citti-fca] Graceful shutdown...");
    listener.stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[Citti-fca] Boot failed:", err.message || err);
  process.exit(1);
});
