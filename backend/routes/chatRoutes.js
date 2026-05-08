const express = require("express");
const { protect } = require("../middleware/auth");
const {
  createConversation,
  getUserConversations,
  getConversationMessages,
  addUserMessage,
  renameConversation,
  deleteConversation,
} = require("../controllers/chatController");

const router = express.Router();

router.post("/conversations", protect, createConversation);
router.get("/conversations", protect, getUserConversations);
router.get("/conversations/:id", protect, getConversationMessages);
router.post("/conversations/:id/messages", protect, addUserMessage);
router.patch("/conversations/:id", protect, renameConversation);
router.delete("/conversations/:id", protect, deleteConversation);

module.exports = router;
