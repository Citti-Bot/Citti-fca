const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { SmartCommandRouter, loadCommandPlugins } = require("../index");

test("ai command handles missing API key and empty prompt safely", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const router = new SmartCommandRouter({ prefix: "!", defaultCooldownMs: 0 });
    const res = loadCommandPlugins(path.join(__dirname, "..", "commands"), router);
    assert.ok(res.loaded >= 9);

    const aiCmd = router.resolveCommand("ai");
    if (aiCmd) aiCmd.cooldownMs = 0;

    const sent = [];
    const fakeApi = {
      queue: { pausedUntil: 0 },
      sendMessage: async (threadID, body) => { sent.push({ threadID, body }); }
    };

    await router.handle(fakeApi, { type: "message", threadID: "t1", senderID: "u1", body: "!ai" });
    assert.match(sent[sent.length - 1].body, /Usage: !ai/);

    await router.handle(fakeApi, { type: "message", threadID: "t1", senderID: "u1", body: "!ai hello" });
    assert.match(sent[sent.length - 1].body, /missing GEMINI_API_KEY/);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});
