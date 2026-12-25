const path = require("path");
const { login } = require("../index");

async function main() {
  const appStatePath = process.env.APPSTATE_PATH || path.join(__dirname, "..", "appstate.json");

  const api = await login(appStatePath, {
    minDelayMs: 1500,
    maxDelayMs: 3200,
    sendMinGapMs: 2500,
    sendJitterMs: 2000
  });

  console.log("[Citti-fca] Logged in as:", api.getUserID());

  const listener = api.listenMqtt(async (err, event) => {
    if (err) {
      console.error("[Citti-fca] Listener error:", err.message || err);
      return;
    }

    if (event.type === "message") {
      console.log(`[MSG] ${event.threadID} <- ${event.senderID}: ${event.body}`);

      if (event.body.trim().toLowerCase() === "!ping") {
        await api.sendTypingIndicator(event.threadID, true);
        await api.sendMessage(event.threadID, "Pong! (Citti-fca)", { isGroup: event.isGroup });
        await api.sendTypingIndicator(event.threadID, false);
        await api.markAsRead(event.threadID);
      }
    }
  });

  process.on("SIGINT", () => {
    console.log("\n[Citti-fca] Shutting down safely...");
    listener.stop();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[Citti-fca] Startup failed:", err.message || err);
  process.exit(1);
});
