module.exports = [
  {
    name: "ping",
    aliases: ["p"],
    role: "user",
    cooldownMs: 3000,
    description: "Check latency and guarded engine state.",
    run: async ({ reply, health, api }) => {
      const snap = health ? health.snapshot({ queuePausedUntil: api.queue.pausedUntil }) : null;
      const pausedNote = snap && snap.queuePaused ? ` (Queue paused: ${snap.queueCooldownLeftSec}s left)` : "";
      await reply(`Pong! Citti-fca online${pausedNote}.`);
    }
  },
  {
    name: "help",
    aliases: ["menu", "cmd"],
    role: "user",
    cooldownMs: 5000,
    description: "Show commands available to your role.",
    run: async ({ reply, router, role }) => {
      const rank = { user: 1, admin: 2, owner: 3 };
      const allowed = Array.from(router.commands.values()).filter(
        (c) => (rank[role] || 1) >= (rank[c.role] || 1)
      );
      const lines = allowed.map((c) => `${router.prefix}${c.name} [${c.role}] - ${c.description}`);
      await reply(`Available Commands:\n${lines.join("\n")}`);
    }
  },
  {
    name: "status",
    aliases: ["health", "diag"],
    role: "admin",
    cooldownMs: 6000,
    description: "Runtime metrics, queue state, and risk signals.",
    run: async ({ reply, health, router, api }) => {
      const snap = health.snapshot({
        queuePausedUntil: api.queue.pausedUntil,
        registeredCommands: router.commands.size
      });
      await reply(
        [
          `Uptime: ${snap.uptimeSec}s`,
          `Commands: ${snap.registeredCommands}`,
          `Queue Paused: ${snap.queuePaused} (${snap.queueCooldownLeftSec}s)`,
          `Messages In/Out: ${snap.messagesReceived}/${snap.messagesSent}`,
          `Commands OK/Err: ${snap.commandsExecuted}/${snap.commandErrors}`,
          `Risk Events: ${snap.riskEvents}`
        ].join("\n")
      );
    }
  },
  {
    name: "pause",
    role: "owner",
    cooldownMs: 2000,
    description: "Pause outbound send queue for N minutes (default 5).",
    run: async ({ args, reply, api }) => {
      const mins = Math.max(1, Math.min(120, Number(args[0]) || 5));
      api.pauseQueue(mins * 60 * 1000);
      await reply(`Send queue paused for ${mins} minute(s).`);
    }
  },
  {
    name: "resume",
    role: "owner",
    cooldownMs: 2000,
    description: "Resume outbound send queue immediately.",
    run: async ({ reply, api }) => {
      api.queue.pausedUntil = 0;
      await reply("Send queue resumed.");
    }
  }
];
