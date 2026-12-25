class SmartCommandRouter {
  constructor({
    prefix = "!",
    owners = [],
    admins = [],
    defaultCooldownMs = 4000,
    maxGlobalPerMinute = 25,
    health = null
  } = {}) {
    this.prefix = prefix;
    this.owners = new Set(owners.map(String));
    this.admins = new Set(admins.map(String));
    this.defaultCooldownMs = defaultCooldownMs;
    this.maxGlobalPerMinute = maxGlobalPerMinute;
    this.health = health;

    this.commands = new Map();
    this.cooldowns = new Map();
    this.errorCounts = new Map();
    this.disabledUntil = new Map();
    this.globalTimestamps = [];
  }

  register(def) {
    if (!def || !def.name || typeof def.run !== "function") {
      throw new Error("INVALID_COMMAND_DEFINITION");
    }
    const name = String(def.name).toLowerCase();
    this.commands.set(name, {
      name,
      aliases: (def.aliases || []).map((a) => String(a).toLowerCase()),
      role: def.role || "user", // user | admin | owner
      cooldownMs: typeof def.cooldownMs === "number" ? def.cooldownMs : this.defaultCooldownMs,
      description: def.description || "No description provided.",
      run: def.run
    });
    return this;
  }

  getRole(senderID) {
    const id = String(senderID);
    if (this.owners.has(id)) return "owner";
    if (this.admins.has(id)) return "admin";
    return "user";
  }

  hasPermission(userRole, requiredRole) {
    const rank = { user: 1, admin: 2, owner: 3 };
    return (rank[userRole] || 0) >= (rank[requiredRole] || 1);
  }

  resolveCommand(inputName) {
    const target = String(inputName || "").toLowerCase();
    if (this.commands.has(target)) return this.commands.get(target);
    for (const cmd of this.commands.values()) {
      if (cmd.aliases.includes(target)) return cmd;
    }
    return null;
  }

  suggestCommand(inputName) {
    const target = String(inputName || "").toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const name of this.commands.keys()) {
      let matches = 0;
      for (const ch of target) {
        if (name.includes(ch)) matches += 1;
      }
      const score = matches / Math.max(name.length, target.length, 1);
      if (score > bestScore && score >= 0.6) {
        bestScore = score;
        best = name;
      }
    }
    return best;
  }

  _checkGlobalRateLimit() {
    const now = Date.now();
    this.globalTimestamps = this.globalTimestamps.filter((t) => now - t < 60000);
    if (this.globalTimestamps.length >= this.maxGlobalPerMinute) {
      return false;
    }
    this.globalTimestamps.push(now);
    return true;
  }

  async handle(api, event, context = {}) {
    if (!event || event.type !== "message" || !event.body) return false;
    this.health?.recordMessageIn();

    const text = event.body.trim();
    if (!text.startsWith(this.prefix)) return false;

    const parts = text.slice(this.prefix.length).trim().split(/\s+/);
    const rawCmd = parts.shift();
    if (!rawCmd) return false;

    const cmd = this.resolveCommand(rawCmd);
    if (!cmd) {
      const hint = this.suggestCommand(rawCmd);
      if (hint) {
        await api.sendMessage(
          event.threadID,
          `Unknown command "${rawCmd}". Did you mean "${this.prefix}${hint}"?`,
          { isGroup: event.isGroup }
        );
      }
      return false;
    }

    const lockUntil = this.disabledUntil.get(cmd.name) || 0;
    if (Date.now() < lockUntil) {
      return false;
    }

    const userRole = this.getRole(event.senderID);
    if (!this.hasPermission(userRole, cmd.role)) {
      await api.sendMessage(
        event.threadID,
        `Permission denied. Requires "${cmd.role}" role.`,
        { isGroup: event.isGroup }
      );
      return false;
    }

    if (!this._checkGlobalRateLimit()) {
      return false;
    }

    const cdKey = `${cmd.name}:${event.senderID}`;
    const lastUsed = this.cooldowns.get(cdKey) || 0;
    if (Date.now() - lastUsed < cmd.cooldownMs) {
      return false;
    }
    this.cooldowns.set(cdKey, Date.now());

    try {
      await cmd.run({
        api,
        event,
        args: parts,
        role: userRole,
        router: this,
        health: this.health,
        guard: context.guard || null,
        reply: async (msg) => {
          const out = await api.sendMessage(event.threadID, msg, { isGroup: event.isGroup });
          this.health?.recordMessageOut();
          return out;
        }
      });
      this.errorCounts.set(cmd.name, 0);
      this.health?.recordCommandOk();
      return true;
    } catch (err) {
      const msg = String(err && err.message ? err.message : "");
      const isRisk = msg.includes("FCA_RISK_SIGNAL") || msg.includes("FCA_CIRCUIT_OPEN");
      this.health?.recordError(err, isRisk);

      const count = (this.errorCounts.get(cmd.name) || 0) + 1;
      this.errorCounts.set(cmd.name, count);
      if (isRisk || count >= 3) {
        this.disabledUntil.set(cmd.name, Date.now() + 5 * 60 * 1000);
      }
      return false;
    }
  }
}

module.exports = { SmartCommandRouter };
