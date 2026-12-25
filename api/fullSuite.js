const { redactText } = require("../core/logger");

function createFullApiSuite({ request, session, queue, cache, logger, config }) {
  const ctx = { request, session, queue, cache, logger, config };

  async function guardedCall(op, payload = {}, { cacheKey = null, ttlMs = 30000, enqueue = false } = {}) {
    if (cacheKey && cache?.get) {
      const hit = cache.get(cacheKey);
      if (hit !== undefined) return hit;
    }

    const exec = async () => {
      const s = session?.getState ? session.getState() : {};
      if (!request?.post && !request?.request) {
        return { ok: true, op, dryRun: true, payload };
      }
      const res = request.post
        ? await request.post(`/api/citti/${op}`, { ...payload, fb_dtsg: s.fb_dtsg || null })
        : await request.request({ method: "POST", path: `/api/citti/${op}`, body: payload });
      if (cacheKey && cache?.set) cache.set(cacheKey, res, ttlMs);
      return res;
    };

    if (enqueue && queue?.enqueue) {
      return queue.enqueue(exec);
    }
    return exec();
  }

  return {
    // Message & Thread
    editMessage: (messageID, text) => guardedCall("editMessage", { messageID, text }, { enqueue: true }),
    sendEmoji: (threadID, emoji, size = "medium") => guardedCall("sendEmoji", { threadID, emoji, size }, { enqueue: true }),
    setMessageReaction: (messageID, reaction) => guardedCall("setMessageReaction", { messageID, reaction }, { enqueue: true }),
    markAsDelivered: (threadID, messageID) => guardedCall("markAsDelivered", { threadID, messageID }),
    markAsRead: (threadID) => guardedCall("markAsRead", { threadID }),
    markAsSeen: (threadID) => guardedCall("markAsSeen", { threadID }),
    sendTypingIndicator: (threadID, isTyping = true) => guardedCall("typing", { threadID, isTyping }),
    setNickname: (threadID, userID, nickname) => guardedCall("setNickname", { threadID, userID, nickname }, { enqueue: true }),
    setTheme: (threadID, themeId) => guardedCall("setTheme", { threadID, themeId }, { enqueue: true }),
    customizeThread: (threadID, patch) => guardedCall("customizeThread", { threadID, patch }, { enqueue: true }),
    lockThreadInfo: (threadID, locked = true) => guardedCall("lockThreadInfo", { threadID, locked }, { enqueue: true }),
    getThreadInfo: (threadID) => guardedCall("threadInfo", { threadID }, { cacheKey: `thread:${threadID}`, ttlMs: 15000 }),
    getThreadHistory: (threadID, limit = 20, before = null) => guardedCall("history", { threadID, limit, before }),
    getThreadList: (limit = 20, tags = ["INBOX"]) => guardedCall("threadList", { limit, tags }, { cacheKey: `list:${tags.join(",")}:${limit}`, ttlMs: 10000 }),
    unsendMessage: (messageID) => guardedCall("unsendMessage", { messageID }, { enqueue: true }),
    pinMessage: (threadID, messageID) => guardedCall("pinMessage", { threadID, messageID }, { enqueue: true }),
    forwardMessage: (targetThreadID, messageID) => guardedCall("forwardMessage", { targetThreadID, messageID }, { enqueue: true }),
    searchMessages: (threadID, query) => guardedCall("searchMessages", { threadID, query }),

    // Group Chat & Notes
    addGroupMember: (threadID, userIDs) => guardedCall("gcAddMember", { threadID, userIDs: [].concat(userIDs) }, { enqueue: true }),
    removeGroupMember: (threadID, userID) => guardedCall("gcRemoveMember", { threadID, userID }, { enqueue: true }),
    promoteAdmin: (threadID, userID) => guardedCall("gcPromoteAdmin", { threadID, userID }, { enqueue: true }),
    demoteAdmin: (threadID, userID) => guardedCall("gcDemoteAdmin", { threadID, userID }, { enqueue: true }),
    setGroupName: (threadID, name) => guardedCall("gcName", { threadID, name }, { enqueue: true }),
    setGroupRules: (threadID, rules) => guardedCall("gcRules", { threadID, rules: [].concat(rules) }, { enqueue: true }),
    createGroupNote: (threadID, title, body) => guardedCall("createNote", { threadID, title, body }, { enqueue: true }),
    listGroupNotes: (threadID) => guardedCall("listNotes", { threadID }, { cacheKey: `notes:${threadID}`, ttlMs: 15000 }),
    leaveGroup: (threadID) => guardedCall("leaveGroup", { threadID }, { enqueue: true }),

    // User & Personal Inbox
    getUserInfo: (userIDs) => guardedCall("userInfo", { userIDs: [].concat(userIDs) }, { cacheKey: `users:${[].concat(userIDs).sort().join(",")}`, ttlMs: 60000 }),
    resolvePhotoUrl: (photoID) => guardedCall("resolvePhotoUrl", { photoID }, { cacheKey: `photo:${photoID}`, ttlMs: 300000 }),
    sendInboxMessage: (userID, body, meta = {}) => guardedCall("inboxSend", { userID, body: redactText(body), meta }, { enqueue: true }),
    listInboxThreads: (limit = 20) => guardedCall("inboxList", { limit }),
    muteThread: (threadID, durationMs = 600000) => guardedCall("muteThread", { threadID, durationMs }),
    archiveThread: (threadID, archive = true) => guardedCall("archiveThread", { threadID, archive }),
    blockUser: (userID) => guardedCall("blockUser", { userID }, { enqueue: true }),

    // Social, Profile & Story
    createPost: (text, opts = {}) => guardedCall("createPost", { text, ...opts }, { enqueue: true }),
    editPost: (postID, text) => guardedCall("editPost", { postID, text }, { enqueue: true }),
    deletePost: (postID) => guardedCall("deletePost", { postID }, { enqueue: true }),
    reactPost: (postID, reaction = "LIKE") => guardedCall("reactPost", { postID, reaction }, { enqueue: true }),
    commentPost: (postID, text) => guardedCall("commentPost", { postID, text }, { enqueue: true }),
    replyComment: (commentID, text) => guardedCall("replyComment", { commentID, text }, { enqueue: true }),
    followUser: (userID) => guardedCall("follow", { userID }, { enqueue: true }),
    unfollowUser: (userID) => guardedCall("unfollow", { userID }, { enqueue: true }),
    sendFriendRequest: (userID) => guardedCall("friendRequest", { userID }, { enqueue: true }),
    acceptFriendRequest: (userID) => guardedCall("friendAccept", { userID }, { enqueue: true }),
    listFriends: (limit = 100) => guardedCall("friendsList", { limit }, { cacheKey: `friends:${limit}`, ttlMs: 120000 }),
    setAvatar: (mediaRef) => guardedCall("setAvatar", { mediaRef }, { enqueue: true }),
    setCover: (mediaRef) => guardedCall("setCover", { mediaRef }, { enqueue: true }),
    createStory: (mediaRef, caption = "") => guardedCall("createStory", { mediaRef, caption }, { enqueue: true }),
    listStories: () => guardedCall("listStories", {}, { cacheKey: "stories", ttlMs: 30000 }),

    // Session, Bot Info & Initial Data
    getBotInfo: () => guardedCall("botInfo", {}, { cacheKey: "bot:info", ttlMs: 60000 }),
    getBotInitialData: () => guardedCall("botInitialData", {}, { cacheKey: "bot:initial", ttlMs: 60000 }),
    refreshSession: async () => (session?.refresh ? session.refresh() : { ok: true }),
    logout: async () => {
      if (cache?.clear) cache.clear();
      if (session?.clear) session.clear();
      return guardedCall("logout", {}, { enqueue: true });
    },

    _context: ctx
  };
}

module.exports = { createFullApiSuite };
