# Citti-fca

Custom, zero-fork Facebook Chat API & guarded bot engine built from scratch by **Shahryar Sabu** (`Citti-Bot`).

## Core Safety & Architecture
- `core/cache.js` — In-memory TTL cache for session tokens (`fb_dtsg`, `jazoest`).
- `core/request.js` — Safe HTTP client with circuit breaker, jittered delays, and risk signal guards.
- `core/session.js` — `appstate` parser and cached `fb_dtsg` fetcher.
- `core/queue.js` — Per-thread serial send queue with automatic pause on risk/circuit signals.
- `core/mqtt.js` — Backoff-guarded MQTT listener with self-message loop prevention.
- `core/middleware.js` — Event deduplication and per-thread flood guard.
- `core/commandRouter.js` — Role-based commands, cooldowns, fuzzy suggestions, and auto-disable circuit protection.
- `core/pluginLoader.js` — Dynamic plugin loader for `commands/*.js`.
- `core/health.js` — Runtime diagnostics and risk metrics.
- `api/sendMessage.js` & `api/threadActions.js` — Queued outbound messaging, typing indicator, and read receipts.

## Quick Check
```bash
npm run check
```

## Security Rules
- Never commit `appstate.json`, `.env`, or Personal Access Tokens (`ghp_...`).
- Revoke any PAT immediately if exposed in screenshots or logs.
