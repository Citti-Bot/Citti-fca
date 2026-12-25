class HealthMonitor {
  constructor() {
    this.startedAt = Date.now();
    this.metrics = {
      messagesReceived: 0,
      messagesSent: 0,
      commandsExecuted: 0,
      commandErrors: 0,
      riskEvents: 0,
      lastRiskAt: null,
      lastError: null
    };
  }

  recordMessageIn() {
    this.metrics.messagesReceived += 1;
  }

  recordMessageOut() {
    this.metrics.messagesSent += 1;
  }

  recordCommandOk() {
    this.metrics.commandsExecuted += 1;
  }

  recordError(err, isRisk = false) {
    this.metrics.commandErrors += 1;
    this.metrics.lastError = String(err && err.message ? err.message : err);
    if (isRisk) {
      this.metrics.riskEvents += 1;
      this.metrics.lastRiskAt = new Date().toISOString();
    }
  }

  snapshot({ queuePausedUntil = 0, registeredCommands = 0 } = {}) {
    const uptimeSec = Math.floor((Date.now() - this.startedAt) / 1000);
    return {
      uptimeSec,
      queuePaused: Date.now() < queuePausedUntil,
      queueCooldownLeftSec: Math.max(0, Math.ceil((queuePausedUntil - Date.now()) / 1000)),
      registeredCommands,
      ...this.metrics
    };
  }
}

module.exports = { HealthMonitor };
