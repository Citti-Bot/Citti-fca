const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const {
  SmartCommandRouter,
  HealthMonitor,
  EventGuardMiddleware,
  loadCommandPlugins,
  buildConfig
} = require("../index");

test("buildConfig merges overrides and safety defaults", () => {
  const cfg = buildConfig({ prefix: ".", owners: ["1001"] });
  assert.equal(cfg.prefix, ".");
  assert.deepEqual(cfg.owners, ["1001"]);
  assert.ok(cfg.safety.sendMinGapMs >= 1000);
});

test("EventGuardMiddleware blocks self messages, duplicates, and flood", () => {
  const guard = new EventGuardMiddleware({ dedupeWindowMs: 10000, maxMsgsPerThreadPerMin: 2 });
  const botID = "999";

  assert.equal(guard.shouldProcess({ type: "message", senderID: botID, threadID: "t1", body: "hi" }, botID), false);
  assert.equal(guard.shouldProcess({ type: "message", senderID: "u1", threadID: "t1", messageID: "m1", body: "hi" }, botID), true);
  assert.equal(guard.shouldProcess({ type: "message", senderID: "u1", threadID: "t1", messageID: "m1", body: "hi" }, botID), false);
  assert.equal(guard.shouldProcess({ type: "message", senderID: "u1", threadID: "t1", messageID: "m2", body: "hi" }, botID), true);
  assert.equal(guard.shouldProcess({ type: "message", senderID: "u1", threadID: "t1", messageID: "m3", body: "hi" }, botID), false);
});

test("loadCommandPlugins loads system commands and enforces roles", async () => {
  const health = new HealthMonitor();
  const router = new SmartCommandRouter({
    prefix: "!",
    owners: ["owner1"],
    admins: ["admin1"],
    defaultCooldownMs: 0,
    health
  });

  const res = loadCommandPlugins(path.join(__dirname, "..", "commands"), router);
  assert.ok(res.loaded >= 4);
  assert.equal(res.skipped.length, 0);

  const sent = [];
  const fakeApi = {
    queue: { pausedUntil: 0 },
    pauseQueue: (ms) => { fakeApi.queue.pausedUntil = Date.now() + ms; },
    sendMessage: async (threadID, body) => { sent.push({ threadID, body }); }
  };

  await router.handle(fakeApi, { type: "message", threadID: "g1", senderID: "user1", body: "!status" });
  assert.match(sent[sent.length - 1].body, /Permission denied/);

  await router.handle(fakeApi, { type: "message", threadID: "g1", senderID: "admin1", body: "!status" });
  assert.match(sent[sent.length - 1].body, /Uptime:/);
});
