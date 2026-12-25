class EventGuardMiddleware {
  constructor({ dedupeWindowMs = 15000, ignoredThreads = new Set(), maxMsgsPerThreadPerMin = 20 } = {}) {
    this.dedupeWindowMs = dedupeWindowMs;
    this.ignoredThreads = ignoredThreads;
    this.maxMsgsPerThreadPerMin = maxMsgsPerThreadPerMin;
    this.seenEvents = new Map();
    this.threadCounters = new Map();
  }

  _cleanup(now) {
    for (const [key, exp] of this.seenEvents.entries()) {
      if (exp <= now) this.seenEvents.delete(key);
    }
  }

  shouldProcess(event, botUserID) {
    if (!event || event.type !== "message") return false;
    const now = Date.now();
    this._cleanup(now);

    const senderID = String(event.senderID || "");
    const threadID = String(event.threadID || "");
    if (!senderID || !threadID || senderID === String(botUserID)) return false;
    if (this.ignoredThreads.has(threadID)) return false;

    const dedupeKey = event.messageID
      ? `mid:${event.messageID}`
      : `hash:${threadID}:${senderID}:${String(event.body || "").slice(0, 80)}:${Math.floor(now / 2000)}`;

    if (this.seenEvents.has(dedupeKey)) return false;
    this.seenEvents.set(dedupeKey, now + this.dedupeWindowMs);

    const bucket = (this.threadCounters.get(threadID) || []).filter((t) => now - t < 60000);
    if (bucket.length >= this.maxMsgsPerThreadPerMin) return false;
    bucket.push(now);
    this.threadCounters.set(threadID, bucket);

    return true;
  }
}

module.exports = { EventGuardMiddleware };
