class SafeSendQueue {
  constructor({ minGapMs = 1800, jitterMs = 1400, maxRetries = 2 } = {}) {
    this.minGapMs = minGapMs;
    this.jitterMs = jitterMs;
    this.maxRetries = maxRetries;
    this.queues = new Map();
    this.pausedUntil = 0;
  }

  pause(durationMs = 5 * 60 * 1000) {
    this.pausedUntil = Date.now() + durationMs;
  }

  enqueue(threadID, taskFn) {
    const key = String(threadID || "default");
    const prev = this.queues.get(key) || Promise.resolve();

    const next = prev.catch(() => {}).then(async () => {
      if (Date.now() < this.pausedUntil) {
        throw new Error("SEND_QUEUE_PAUSED: Safety cooldown active.");
      }

      const wait = this.minGapMs + Math.floor(Math.random() * this.jitterMs);
      await new Promise((r) => setTimeout(r, wait));

      let attempt = 0;
      while (true) {
        try {
          return await taskFn();
        } catch (err) {
          const msg = String(err && err.message ? err.message : "");
          if (msg.includes("FCA_RISK_SIGNAL") || msg.includes("FCA_CIRCUIT_OPEN")) {
            this.pause();
            throw err;
          }
          attempt += 1;
          if (attempt > this.maxRetries) throw err;
          await new Promise((r) => setTimeout(r, attempt * 2500));
        }
      }
    });

    this.queues.set(key, next);
    return next;
  }
}

module.exports = { SafeSendQueue };
