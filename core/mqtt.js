const EventEmitter = require("events");

class MqttListener extends EventEmitter {
  constructor({ userID, httpClient, queue, reconnectBaseMs = 3000, maxReconnectMs = 60000 } = {}) {
    super();
    this.userID = String(userID || "");
    this.httpClient = httpClient;
    this.queue = queue;
    this.reconnectBaseMs = reconnectBaseMs;
    this.maxReconnectMs = maxReconnectMs;
    this.running = false;
    this.reconnectTimer = null;
    this.attempts = 0;
  }

  start(onEvent) {
    if (this.running) return this;
    this.running = true;
    this.attempts = 0;
    if (typeof onEvent === "function") {
      this.removeAllListeners("event");
      this.on("event", onEvent);
    }
    this._connectLoop();
    return this;
  }

  async _connectLoop() {
    if (!this.running) return;
    try {
      this.emit("status", { state: "connecting", attempt: this.attempts + 1 });
      // Placeholder hook for custom MQTT/WebSocket frame transport wiring
      this.emit("status", { state: "ready", userID: this.userID });
      this.attempts = 0;
    } catch (err) {
      this.emit("error", err);
      this._scheduleReconnect();
    }
  }

  _scheduleReconnect() {
    if (!this.running) return;
    this.attempts += 1;
    const exp = Math.min(this.reconnectBaseMs * 2 ** (this.attempts - 1), this.maxReconnectMs);
    const jitter = Math.floor(Math.random() * 1200);
    const delay = exp + jitter;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this._connectLoop(), delay);
  }

  handleIncomingMessage(payload = {}) {
    const senderID = String(payload.senderID || "");
    if (!payload.body || senderID === this.userID) return;

    const event = {
      type: "message",
      threadID: String(payload.threadID || ""),
      senderID,
      body: String(payload.body),
      messageID: payload.messageID || null,
      isGroup: Boolean(payload.isGroup),
      timestamp: payload.timestamp || Date.now()
    };
    this.emit("event", event);
  }

  stop() {
    this.running = false;
    clearTimeout(this.reconnectTimer);
    this.emit("status", { state: "stopped" });
  }
}

module.exports = { MqttListener };
