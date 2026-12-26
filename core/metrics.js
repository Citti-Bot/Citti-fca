class MetricsCollector {
  constructor({ alertWebhookUrl = process.env.ALERT_WEBHOOK_URL || "" } = {}) {
    this.alertWebhookUrl = alertWebhookUrl;
    this.startedAt = Date.now();
    this.counters = {
      eventsProcessed: 0,
      duplicatesBlocked: 0,
      commandsExecuted: 0,
      errors: 0,
      throttles: 0,
      circuitOpens: 0
    };
    this.latencies = [];
  }

  inc(name, delta = 1) {
    if (Object.prototype.hasOwnProperty.call(this.counters, name)) {
      this.counters[name] += delta;
    }
  }

  recordLatency(ms) {
    this.latencies.push(Number(ms) || 0);
    if (this.latencies.length > 200) this.latencies.shift();
  }

  snapshot() {
    const avgLatencyMs = this.latencies.length
      ? Math.round(this.latencies.reduce((a, b) => a + b, 0) / this.latencies.length)
      : 0;
    return {
      uptimeSec: Math.round((Date.now() - this.startedAt) / 1000),
      avgLatencyMs,
      ...this.counters
    };
  }

  async sendAlert(title, details = {}) {
    if (!this.alertWebhookUrl) return { sent: false, reason: "no_webhook" };
    try {
      const res = await fetch(this.alertWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, details, snapshot: this.snapshot(), ts: new Date().toISOString() })
      });
      return { sent: res.ok, status: res.status };
    } catch (err) {
      return { sent: false, error: err.message };
    }
  }
}

module.exports = { MetricsCollector };
