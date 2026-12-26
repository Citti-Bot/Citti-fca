class AdaptiveRateLimiter {
  constructor({ baseDelayMs = 800, maxDelayMs = 15000, backoffFactor = 1.8, recoverStepMs = 150 } = {}) {
    this.baseDelayMs = baseDelayMs;
    this.maxDelayMs = maxDelayMs;
    this.backoffFactor = backoffFactor;
    this.recoverStepMs = recoverStepMs;
    this.state = new Map();
  }

  _get(threadID) {
    const key = String(threadID || "global");
    if (!this.state.has(key)) {
      this.state.set(key, { delayMs: this.baseDelayMs, lastAt: 0, penalties: 0 });
    }
    return this.state.get(key);
  }

  getDelay(threadID) {
    return this._get(threadID).delayMs;
  }

  onSuccess(threadID) {
    const s = this._get(threadID);
    s.penalties = Math.max(0, s.penalties - 1);
    s.delayMs = Math.max(this.baseDelayMs, s.delayMs - this.recoverStepMs);
    s.lastAt = Date.now();
  }

  onThrottle(threadID) {
    const s = this._get(threadID);
    s.penalties += 1;
    s.delayMs = Math.min(this.maxDelayMs, Math.ceil(s.delayMs * this.backoffFactor));
    s.lastAt = Date.now();
    return s.delayMs;
  }

  async waitTurn(threadID) {
    const s = this._get(threadID);
    const elapsed = Date.now() - s.lastAt;
    const remain = s.delayMs - elapsed;
    if (remain > 0) {
      await new Promise((r) => setTimeout(r, remain));
    }
    s.lastAt = Date.now();
  }
}

class IdempotencyGuard {
  constructor({ ttlMs = 120000, maxSize = 5000 } = {}) {
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
    this.seen = new Map();
  }

  _prune(now) {
    for (const [k, exp] of this.seen) {
      if (exp <= now) this.seen.delete(k);
    }
    while (this.seen.size > this.maxSize) {
      const oldest = this.seen.keys().next().value;
      this.seen.delete(oldest);
    }
  }

  checkAndMark(id) {
    if (!id) return { duplicate: false };
    const now = Date.now();
    this._prune(now);
    const key = String(id);
    if (this.seen.has(key) && this.seen.get(key) > now) {
      return { duplicate: true };
    }
    this.seen.set(key, now + this.ttlMs);
    return { duplicate: false };
  }
}

module.exports = { AdaptiveRateLimiter, IdempotencyGuard };
