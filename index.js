const fs = require("fs");
const path = require("path");
const { MemoryCache } = require("./core/cache");
const { SafeHttpClient } = require("./core/request");
const { parseAppState, extractTokensFromHtml, fetchFbDtsg } = require("./core/session");
const { SafeSendQueue } = require("./core/queue");
const { createSendMessage } = require("./api/sendMessage");
const { MqttListener } = require("./core/mqtt");
const { createThreadActions } = require("./api/threadActions");
const { HealthMonitor } = require("./core/health");
const { SmartCommandRouter } = require("./core/commandRouter");
const { buildConfig } = require("./core/config");
const { EventGuardMiddleware } = require("./core/middleware");
const { loadCommandPlugins } = require("./core/pluginLoader");
const { GuardedLogger, redactText } = require("./core/logger");
const {
  encryptSessionData,
  decryptSessionData,
  saveEncryptedAppState,
  loadEncryptedAppState
} = require("./core/cryptoSession");

function loadAppState(appStateOrPath) {
  if (Array.isArray(appStateOrPath)) return appStateOrPath;
  if (typeof appStateOrPath === "string") {
    const fullPath = path.resolve(appStateOrPath);
    const raw = fs.readFileSync(fullPath, "utf8");
    return JSON.parse(raw);
  }
  throw new Error("INVALID_APPSTATE_INPUT");
}

function login(appStateInput, options = {}, callback) {
  const run = async () => {
    const rawState = loadAppState(appStateInput);
    const sessionData = parseAppState(rawState);

    if (!sessionData || !sessionData.userID || !sessionData.cookieHeader) {
      throw new Error("INVALID_SESSION: Missing c_user or cookies.");
    }

    const cache = new MemoryCache({
      defaultTtlMs: options.cacheTtlMs || 5 * 60 * 1000
    });

    const httpClient = new SafeHttpClient({
      cookieHeader: sessionData.cookieHeader,
      userAgent: options.userAgent,
      proxy: options.proxy,
      minDelayMs: options.minDelayMs || 1200,
      maxDelayMs: options.maxDelayMs || 2800
    });

    const queue = new SafeSendQueue({
      minGapMs: options.sendMinGapMs || 2200,
      jitterMs: options.sendJitterMs || 1800,
      maxRetries: options.maxRetries ?? 2
    });

    const session = {
      userID: sessionData.userID,
      cookieHeader: sessionData.cookieHeader,
      extractTokensFromHtml,
      fetchFbDtsg: (ttlMs) => fetchFbDtsg(httpClient, cache, sessionData.userID, ttlMs)
    };

    const sendMessage = createSendMessage({
      httpClient,
      cache,
      session,
      queue
    });

    const threadActions = createThreadActions({
      httpClient,
      cache,
      session,
      queue
    });

    const mqtt = new MqttListener({
      userID: sessionData.userID,
      httpClient,
      queue
    });

    const listenMqtt = (cb) => {
      mqtt.start((event) => {
        if (typeof cb === "function") cb(null, event);
      });
      return {
        stop: () => mqtt.stop(),
        mqtt
      };
    };

    return {
      getUserID: () => sessionData.userID,
      listenMqtt,
      stopMqtt: () => mqtt.stop(),
      sendMessage,
      markAsRead: threadActions.markAsRead,
      sendTypingIndicator: threadActions.sendTypingIndicator,
      pauseQueue: (ms) => queue.pause(ms),
      cache,
      httpClient,
      queue,
      createRouter: (routerOpts = {}) => new SmartCommandRouter({
        ...routerOpts,
        health: routerOpts.health || new HealthMonitor()
      }),
      HealthMonitor
    };
  };

  const promise = run();
  if (typeof callback === "function") {
    promise.then((api) => callback(null, api)).catch((err) => callback(err));
  }
  return promise;
}

const { createFullApiSuite } = require("./api/fullSuite");
const { AtomicJsonStore } = require("./core/storage");
const { AdaptiveRateLimiter, IdempotencyGuard } = require("./core/resilience");
const { MetricsCollector } = require("./core/metrics");
const { reloadCommandPlugins } = require("./core/pluginLoader");
module.exports = {
  AdaptiveRateLimiter,
  IdempotencyGuard,
  MetricsCollector,
  AtomicJsonStore,
  reloadCommandPlugins,
  createFullApiSuite, login, loadAppState, SmartCommandRouter, HealthMonitor, EventGuardMiddleware, loadCommandPlugins, buildConfig, GuardedLogger, redactText, encryptSessionData, decryptSessionData, saveEncryptedAppState, loadEncryptedAppState };
