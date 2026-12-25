const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const FORMAT_VERSION = 1;
const KEY_LEN = 32;
const IV_LEN = 12;

function deriveKey(secret, saltHex) {
  if (!secret || typeof secret !== "string" || secret.length < 8) {
    throw new Error("INVALID_SESSION_KEY: Secret must be at least 8 characters.");
  }
  const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
  const key = crypto.scryptSync(secret, salt, KEY_LEN);
  return { key, saltHex: salt.toString("hex") };
}

function encryptSessionData(data, secret) {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  const { key, saltHex } = deriveKey(secret);
  const iv = crypto.randomBytes(IV_LEN);

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    v: FORMAT_VERSION,
    alg: "aes-256-gcm",
    kdf: "scrypt",
    salt: saltHex,
    iv: iv.toString("hex"),
    tag: authTag.toString("hex"),
    data: ciphertext.toString("base64")
  };
}

function decryptSessionData(envelope, secret) {
  if (!envelope || envelope.v !== FORMAT_VERSION || envelope.alg !== "aes-256-gcm") {
    throw new Error("UNSUPPORTED_ENCRYPTED_SESSION");
  }
  const { key } = deriveKey(secret, envelope.salt);
  const iv = Buffer.from(envelope.iv, "hex");
  const tag = Buffer.from(envelope.tag, "hex");
  const ciphertext = Buffer.from(envelope.data, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  return JSON.parse(plain);
}

function saveEncryptedAppState(filePath, appState, secret) {
  const fullPath = path.resolve(filePath);
  const envelope = encryptSessionData(appState, secret);
  fs.writeFileSync(fullPath, JSON.stringify(envelope, null, 2) + "\n", { mode: 0o600 });
  return fullPath;
}

function loadEncryptedAppState(filePath, secrets) {
  const fullPath = path.resolve(filePath);
  const raw = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const list = Array.isArray(secrets) ? secrets : [secrets];

  let lastErr = null;
  for (const secret of list) {
    try {
      return decryptSessionData(raw, secret);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("DECRYPT_FAILED");
}

module.exports = {
  encryptSessionData,
  decryptSessionData,
  saveEncryptedAppState,
  loadEncryptedAppState
};
