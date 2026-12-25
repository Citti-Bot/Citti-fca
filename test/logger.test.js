const test = require("node:test");
const assert = require("node:assert/strict");
const { GuardedLogger, redactText } = require("../index");

test("redactText masks PATs, cookies, and fb_dtsg", () => {
  const raw = "cookie=c_user=10001; xs=secret123; fb_dtsg=AQToken999 token=ghp_1234567890abcdefghijklmnop";
  const out = redactText(raw);
  assert.ok(!out.includes("secret123"));
  assert.ok(!out.includes("AQToken999"));
  assert.ok(!out.includes("ghp_1234567890abcdefghijklmnop"));
  assert.ok(out.includes("[REDACTED"));
});

test("GuardedLogger respects level filtering and sink output", () => {
  const lines = [];
  const logger = new GuardedLogger({ level: "warn", sink: (line) => lines.push(line) });
  logger.info("ignored info");
  logger.risk("risk detected", { xs: "topsecret" });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /\[RISK\]/);
  assert.ok(!lines[0].includes("topsecret"));
});
