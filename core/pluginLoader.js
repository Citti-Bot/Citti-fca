const fs = require("fs");
const path = require("path");

function loadCommandPlugins(dirPath, router) {
  const fullDir = path.resolve(dirPath);
  if (!fs.existsSync(fullDir)) return { loaded: 0, skipped: [] };

  const files = fs.readdirSync(fullDir).filter((f) => f.endsWith(".js"));
  let loaded = 0;
  const skipped = [];

  for (const file of files) {
    const fullPath = path.join(fullDir, file);
    try {
      delete require.cache[require.resolve(fullPath)];
      const mod = require(fullPath);
      const defs = Array.isArray(mod) ? mod : Array.isArray(mod.commands) ? mod.commands : [mod];

      for (const def of defs) {
        if (def && def.name && typeof def.run === "function") {
          router.register(def);
          loaded += 1;
        }
      }
    } catch (err) {
      skipped.push({ file, error: err.message || String(err) });
    }
  }

  return { loaded, skipped };
}

module.exports = { loadCommandPlugins };

function reloadCommandPlugins(dirPath, router) {
  const fullDir = require("path").resolve(dirPath);
  for (const key of Object.keys(require.cache)) {
    if (key.startsWith(fullDir)) {
      delete require.cache[key];
    }
  }
  if (router && router.commands instanceof Map) {
    router.commands.clear();
  }
  return loadCommandPlugins(fullDir, router);
}

module.exports.reloadCommandPlugins = reloadCommandPlugins;
