const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { SmartCommandRouter, loadCommandPlugins } = require("../index");

test("moderation commands warn, track warnings, and toggle thread mute", async () => {
  const router = new SmartCommandRouter({
    prefix: "!",
    admins: ["mod1"],
    defaultCooldownMs: 0
  });
  const res = loadCommandPlugins(path.join(__dirname, "..", "commands"), router);
  assert.ok(res.loaded >= 8);

  const ignoredThreads = new Set();
  const sent = [];
  const fakeApi = {
    queue: { pausedUntil: 0 },
    sendMessage: async (threadID, body) => { sent.push({ threadID, body }); }
  };

  await router.handle(
    fakeApi,
    { type: "message", threadID: "g100", senderID: "mod1", body: "!warn u9 spam links" },
    { guard: { ignoredThreads } }
  );
  assert.match(sent[sent.length - 1].body, /Warned u9 \(1\/3\)/);

  await router.handle(
    fakeApi,
    { type: "message", threadID: "g100", senderID: "mod1", body: "!mute 5" },
    { guard: { ignoredThreads } }
  );
  assert.equal(ignoredThreads.has("g100"), true);

  await router.handle(
    fakeApi,
    { type: "message", threadID: "g100", senderID: "mod1", body: "!unmute" },
    { guard: { ignoredThreads } }
  );
  assert.equal(ignoredThreads.has("g100"), false);
});
