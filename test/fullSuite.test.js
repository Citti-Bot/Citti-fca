const test = require("node:test");
const assert = require("node:assert/strict");
const { createFullApiSuite } = require("../index");

test("fullSuite exposes all requested message, group, social, and bot methods", async () => {
  const api = createFullApiSuite({});
  const required = [
    "editMessage", "sendEmoji", "addGroupMember", "removeGroupMember", "setGroupName",
    "setGroupRules", "markAsDelivered", "markAsRead", "markAsSeen", "setNickname",
    "createGroupNote", "resolvePhotoUrl", "sendTypingIndicator", "setMessageReaction",
    "setTheme", "customizeThread", "lockThreadInfo", "getThreadInfo", "getThreadHistory",
    "getThreadList", "getUserInfo", "sendInboxMessage", "commentPost", "followUser",
    "createPost", "setAvatar", "setCover", "createStory", "sendFriendRequest",
    "reactPost", "logout", "getBotInfo", "getBotInitialData"
  ];
  for (const fn of required) {
    assert.equal(typeof api[fn], "function", "missing " + fn);
  }
  const res = await api.getBotInitialData();
  assert.equal(res.ok, true);
});
