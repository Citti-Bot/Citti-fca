const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  encryptSessionData,
  decryptSessionData,
  saveEncryptedAppState,
  loadEncryptedAppState
} = require("../index");

test("encrypt and decrypt session data with key rotation fallback", () => {
  const state = [{ key: "c_user", value: "10001" }];
  const enc = encryptSessionData(state, "old-secret-key-123");
  assert.equal(enc.alg, "aes-256-gcm");

  const dec = decryptSessionData(enc, "old-secret-key-123");
  assert.deepEqual(dec, state);

  const tmpFile = path.join(os.tmpdir(), `citti-appstate-${Date.now()}.enc.json`);
  saveEncryptedAppState(tmpFile, state, "old-secret-key-123");

  const rotated = loadEncryptedAppState(tmpFile, ["new-secret-key-999", "old-secret-key-123"]);
  assert.deepEqual(rotated, state);

  fs.unlinkSync(tmpFile);
});

test("rejects tampered ciphertext", () => {
  const enc = encryptSessionData([{ key: "xs", value: "abc" }], "secret-key-123");
  enc.data = "AAAA" + enc.data.slice(4);
  assert.throws(() => decryptSessionData(enc, "secret-key-123"));
});
