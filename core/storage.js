const fs = require("fs");
const path = require("path");

class AtomicJsonStore {
  constructor(filePath) {
    this.filePath = path.resolve(filePath);
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    this.data = this._loadInitial();
  }

  _loadInitial() {
    if (!fs.existsSync(this.filePath)) return {};
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  flush() {
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2) + "\n", "utf8");
    fs.renameSync(tmpPath, this.filePath);
  }

  getNamespace(ns, fallback = {}) {
    if (!this.data[ns] || typeof this.data[ns] !== "object") {
      this.data[ns] = structuredClone(fallback);
    }
    return this.data[ns];
  }

  setNamespace(ns, value) {
    this.data[ns] = value;
    this.flush();
  }

  get(ns, key, fallback = null) {
    const bucket = this.getNamespace(ns, {});
    return Object.prototype.hasOwnProperty.call(bucket, key) ? bucket[key] : fallback;
  }

  set(ns, key, value) {
    const bucket = this.getNamespace(ns, {});
    bucket[key] = value;
    this.flush();
  }

  delete(ns, key) {
    const bucket = this.getNamespace(ns, {});
    delete bucket[key];
    this.flush();
  }
}

module.exports = { AtomicJsonStore };
