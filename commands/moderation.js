const warningsStore = new Map();

function getWarnKey(threadID, userID) {
  return `${String(threadID)}:${String(userID)}`;
}

module.exports = [
  {
    name: "warn",
    aliases: ["w"],
    role: "admin",
    cooldownMs: 2500,
    description: "Issue a tracked warning to a user ID in the current thread.",
    run: async ({ event, args, reply }) => {
      const targetID = args[0];
      if (!targetID) {
        await reply("Usage: !warn <userID> [reason]");
        return;
      }
      const reason = args.slice(1).join(" ").trim() || "Rule violation";
      const key = getWarnKey(event.threadID, targetID);
      const list = warningsStore.get(key) || [];
      list.push({ reason, by: String(event.senderID), at: new Date().toISOString() });
      warningsStore.set(key, list);

      const note = list.length >= 3 ? " (Threshold 3/3 reached — review for action)" : "";
      await reply(`Warned ${targetID} (${list.length}/3). Reason: ${reason}${note}`);
    }
  },
  {
    name: "warnings",
    aliases: ["warns"],
    role: "admin",
    cooldownMs: 3000,
    description: "Check recorded warnings for a user ID in this thread.",
    run: async ({ event, args, reply }) => {
      const targetID = args[0] || String(event.senderID);
      const list = warningsStore.get(getWarnKey(event.threadID, targetID)) || [];
      if (!list.length) {
        await reply(`No warnings recorded for ${targetID}.`);
        return;
      }
      const latest = list.slice(-3).map((w, i) => `${i + 1}. ${w.reason}`).join("\n");
      await reply(`Warnings for ${targetID} (${list.length} total):\n${latest}`);
    }
  },
  {
    name: "mute",
    role: "admin",
    cooldownMs: 2500,
    description: "Mute bot responses in the current thread for N minutes (default 10).",
    run: async ({ event, args, reply, guard }) => {
      if (!guard || !guard.ignoredThreads) {
        await reply("Thread guard is not attached to this runtime.");
        return;
      }
      const mins = Math.max(1, Math.min(240, Number(args[0]) || 10));
      const threadID = String(event.threadID);
      guard.ignoredThreads.add(threadID);
      setTimeout(() => guard.ignoredThreads.delete(threadID), mins * 60 * 1000).unref?.();
      await reply(`Thread muted for ${mins} minute(s).`);
    }
  },
  {
    name: "unmute",
    role: "admin",
    cooldownMs: 2500,
    description: "Unmute bot responses in the current thread.",
    run: async ({ event, reply, guard }) => {
      if (!guard || !guard.ignoredThreads) {
        await reply("Thread guard is not attached to this runtime.");
        return;
      }
      guard.ignoredThreads.delete(String(event.threadID));
      await reply("Thread unmuted.");
    }
  }
];
