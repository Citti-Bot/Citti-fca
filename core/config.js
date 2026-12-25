function buildConfig(overrides = {}) {
  const env = process.env;
  return {
    prefix: overrides.prefix || env.CITTI_PREFIX || "!",
    owners: Array.from(new Set([...(overrides.owners || []), ...(env.OWNER_ID ? [env.OWNER_ID] : [])].map(String))),
    admins: Array.from(new Set((overrides.admins || []).map(String))),
    ignoredThreads: new Set((overrides.ignoredThreads || []).map(String)),
    safety: {
      minDelayMs: overrides.minDelayMs ?? 1500,
      maxDelayMs: overrides.maxDelayMs ?? 3200,
      sendMinGapMs: overrides.sendMinGapMs ?? 2400,
      sendJitterMs: overrides.sendJitterMs ?? 1900,
      maxRetries: overrides.maxRetries ?? 2,
      maxGlobalPerMinute: overrides.maxGlobalPerMinute ?? 25,
      defaultCooldownMs: overrides.defaultCooldownMs ?? 4000,
      dedupeWindowMs: overrides.dedupeWindowMs ?? 15000,
      cacheTtlMs: overrides.cacheTtlMs ?? 5 * 60 * 1000
    },
    transport: {
      userAgent: overrides.userAgent || env.CITTI_UA || undefined,
      proxy: overrides.proxy || env.HTTPS_PROXY || env.HTTP_PROXY || undefined
    }
  };
}

module.exports = { buildConfig };
