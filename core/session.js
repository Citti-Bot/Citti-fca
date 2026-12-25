function parseAppState(appState) {
  if (!Array.isArray(appState) || appState.length === 0) {
    throw new Error("INVALID_APPSTATE: Expected a non-empty array.");
  }

  const jar = new Map();
  for (const item of appState) {
    const key = item.key || item.name;
    if (key && item.value !== undefined) {
      jar.set(key, String(item.value));
    }
  }

  const userID = jar.get("c_user") || jar.get("i_user");
  if (!userID) {
    throw new Error("INVALID_SESSION: Missing c_user cookie.");
  }

  const cookieHeader = Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");

  return { userID, jar, cookieHeader };
}

function extractTokensFromHtml(html = "") {
  const dtsgMatch =
    html.match(/"DTSGInitialData",\[\],\{"token":"([^"]+)"\}/) ||
    html.match(/name="fb_dtsg" value="([^"]+)"/) ||
    html.match(/"fb_dtsg":"([^"]+)"/);

  const fb_dtsg = dtsgMatch ? dtsgMatch[1] : null;

  let jazoest = null;
  if (fb_dtsg) {
    let sum = 0;
    for (let i = 0; i < fb_dtsg.length; i++) sum += fb_dtsg.charCodeAt(i);
    jazoest = `2${sum}`;
  }

  const revMatch = html.match(/"client_revision":(\d+)/) || html.match(/"server_revision":(\d+)/);
  const rev = revMatch ? revMatch[1] : "1";

  return { fb_dtsg, jazoest, rev };
}

module.exports = { parseAppState, extractTokensFromHtml };
