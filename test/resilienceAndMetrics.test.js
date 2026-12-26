const test = require("node:test");
const assert = require("node:assert/strict");
const { AdaptiveRateLimiter, IdempotencyGuard, MetricsCollector } = require("../index");

test("AdaptiveRateLimiter backs off on throttle and recovers on success", () => {
  const rl = new AdaptiveRateLimiter({ baseDelayMs: 500, maxDelayMs: 5000, backoffFactor: 2, recoverStepMs: 200 });
  assert.equal(rl.getDelay("g1"), 500);
  rl.onThrottle("g1");
  assert.equal(rl.getDelay("g1"), 1000);
  rl.onSuccess("g1");
  assert.equal(rl.getDelay("g1"), 800);
});

test("IdempotencyGuard blocks duplicate eventIDs within TTL", () => {
  const guard = new IdempotencyGuard({ ttlMs: 5000 });
  assert.equal(guard.checkAndMark("evt_101").duplicate, false);
  assert.equal(guard.checkAndMark("evt_101").duplicate, true);
  assert.equal(guard.checkAndMark("evt_102").duplicate, false);
});

test("MetricsCollector tracks counters and latency snapshot", () => {
  const m = new MetricsCollector();
  m.inc("eventsProcessed", 3);
  m.inc("commandsExecuted", 1);
  m.recordLatency(40);
  m.recordLatency(60);
  const snap = m.snapshot();
  assert.equal(snap.eventsProcessed, 3);
  assert.equal(snap.commandsExecuted, 1);
  assert.equal(snap.avgLatencyMs, 50);
});
