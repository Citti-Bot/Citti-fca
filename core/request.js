const axios = require("axios");

class SafeHttpClient {
  constructor({ cookieHeader, userAgent, cooldownMs = 5 * 60 * 1000 }) {
    this.cooldownMs = cooldownMs;
    this.circuitOpenUntil = 0;
    this.lastRequestAt = 0;
    this.minDelayMs = 450;

    this.defaultHeaders = {
      "User-Agent": userAgent || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Accept": "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      "Origin": "https://www.facebook.com",
      "Referer": "https://www.facebook.com/",
      "Cookie": cookieHeader
    };

    this.client = axios.create({
      timeout: 20000,
      headers: this.defaultHeaders
    });
  }

  isCircuitOpen() {
    return Date.now() < this.circuitOpenUntil;
  }

  tripCircuit(reason) {
    this.circuitOpenUntil = Date.now() + this.cooldownMs;
    console.error(`[CIRCUIT BREAKER] Tripped for ${this.cooldownMs / 1000}s. Reason: ${reason}`);
  }

  async throttle() {
    const elapsed = Date.now() - this.lastRequestAt;
    const jitter = Math.floor(Math.random() * 350);
    const wait = this.minDelayMs + jitter - elapsed;
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    this.lastRequestAt = Date.now();
  }

  checkRiskSignals(text = "") {
    const riskPatterns = ["checkpoint", "1357004", "1357001", "temporarily blocked", "rate limit"];
    const lower = String(text).toLowerCase();
    for (const p of riskPatterns) {
      if (lower.includes(p)) {
        this.tripCircuit(`Detected risk signal: ${p}`);
        throw new Error(`FCA_RISK_SIGNAL: ${p}`);
      }
    }
  }

  async request(config) {
    if (this.isCircuitOpen()) {
      throw new Error("FCA_CIRCUIT_OPEN: Requests paused for safety cooldown.");
    }
    await this.throttle();

    const res = await this.client.request(config);
    const bodyText = typeof res.data === "string" ? res.data : JSON.stringify(res.data || "");
    this.checkRiskSignals(bodyText);
    return res;
  }
}

module.exports = { SafeHttpClient };
