function createThreadActions({ httpClient, cache, session, queue }) {
  async function markAsRead(threadID) {
    if (!threadID) throw new Error("INVALID_THREAD_ID");
    return queue.enqueue(threadID, async () => {
      const tokens = await session.fetchFbDtsg(httpClient, cache, session.userID);
      const params = new URLSearchParams({
        ids: JSON.stringify({ [String(threadID)]: true }),
        __user: String(session.userID),
        __a: "1",
        __rev: String(tokens.rev || "1"),
        fb_dtsg: tokens.fb_dtsg,
        jazoest: tokens.jazoest || ""
      });

      const res = await httpClient.request({
        method: "POST",
        url: "https://www.facebook.com/ajax/mercury/change_read_status.php",
        data: params.toString(),
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      });

      return { threadID: String(threadID), status: res.status };
    });
  }

  async function sendTypingIndicator(threadID, isTyping = true) {
    if (!threadID) throw new Error("INVALID_THREAD_ID");
    return queue.enqueue(threadID, async () => {
      const tokens = await session.fetchFbDtsg(httpClient, cache, session.userID);
      const params = new URLSearchParams({
        typ: isTyping ? "1" : "0",
        to: String(threadID),
        thread: String(threadID),
        __user: String(session.userID),
        __a: "1",
        __rev: String(tokens.rev || "1"),
        fb_dtsg: tokens.fb_dtsg,
        jazoest: tokens.jazoest || ""
      });

      const res = await httpClient.request({
        method: "POST",
        url: "https://www.facebook.com/ajax/messaging/typ.php",
        data: params.toString(),
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      });

      return { threadID: String(threadID), isTyping: Boolean(isTyping), status: res.status };
    });
  }

  return { markAsRead, sendTypingIndicator };
}

module.exports = { createThreadActions };
