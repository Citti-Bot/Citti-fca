const path = require("path");
const { loadAppState, saveEncryptedAppState } = require("../index");

function main() {
  const inputPath = process.argv[2] || path.join(process.cwd(), "appstate.json");
  const outputPath = process.argv[3] || path.join(process.cwd(), "appstate.enc.json");
  const secret = process.env.SESSION_ENC_KEY || process.argv[4];

  if (!secret || secret.length < 8) {
    console.error("Usage: SESSION_ENC_KEY='<8+ chars>' node scripts/encrypt-appstate.js [in.json] [out.enc.json]");
    process.exit(1);
  }

  const state = loadAppState(inputPath);
  const saved = saveEncryptedAppState(outputPath, state, secret);
  console.log("Encrypted appstate saved to:", saved);
}

main();
