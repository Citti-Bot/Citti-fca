const crypto = require("crypto");

function createOfflineThreadingID() {
  const rand = BigInt("0x" + crypto.randomBytes(8).toString("hex"));
  return ((BigInt(Date.now()) << 22n) | (rand & ((1n << 22n) - 1n))).toString();
}

function createSendMessage({ httpClient, cache, session, queue }) {
  return async function sendMessage(threadID, body, options = {}) {
    if (!threadID) throw new Error("INVALID_THREAD_ID");
    const text = typeof body === "string" ? body.trim() : String(body?.body || "").trim();
    if (!text) throw new Error("EMPTY_MESSAGE_BODY");
    if (text.length > 4000) throw new Error("MESSAGE_TOO_LONG");

    return queue.enqueue(threadID, async () => {
      const tokens = await session.fetchFbDtsg(httpClient, cache, session.userID);
      const offlineThreadingId = createOfflineThreadingID();

      const params = new URLSearchParams({
        body: text,
        tids: String(threadID),
        other_user_fbid: options.isGroup ? "" : String(threadID),
        offline_threading_id: offlineThreadingId,
        message_id: offlineThreadingId,
        __user: String(session.userID),
        __a: "1",
        __rev: String(tokens.rev || "1"),
        fb_dtsg: tokens.fb_dtsg,
        jazoest: tokens.jazoest || ""
      });

      const res = await httpClient.request({
        method: "POST",
        url: "https://www.facebook.com/messaging/send/",
        data: params.toString(),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        }
      });

      return {
        threadID: String(threadID),
        offlineThreadingId,
        status: res.status
      };
    });
  };
}

module.exports = { createSendMessage };
