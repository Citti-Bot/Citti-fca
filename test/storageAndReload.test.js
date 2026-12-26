const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { AtomicJsonStore, SmartCommandRouter, loadCommandPlugins, reloadCommandPlugins } = require("../index");

test("AtomicJsonStore persists across instances and reloadCommandPlugins refreshes router", () => {
  const file = path.join(os.tmpdir(), `citti-store-${Date.now()}.json`);
  const s1 = new AtomicJsonStore(file);
  s1.set("warnings", "g1:u1", [{ reason: "spam" }]);

  const s2 = new AtomicJsonStore(file);
  assert.deepEqual(s2.get("warnings", "g1:u1"), [{ reason: "spam" }]);

  const router = new SmartCommandRouter({ prefix: "!", defaultCooldownMs: 0 });
  const cmdDir = path.join(__dirname, "..", "commands");
  const initial = loadCommandPlugins(cmdDir, router);
  const reloaded = reloadCommandPlugins(cmdDir, router);
  assert.equal(reloaded.loaded, initial.loaded);

  try { fs.unlinkSync(file); } catch {}
});
