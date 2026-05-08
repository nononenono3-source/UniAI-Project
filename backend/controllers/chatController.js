const Conversation = require("../models/Conversation");
const Folder = require("../models/Folder");
const User = require("../models/User");

/** Create a new conversation (optionally in a folder) */
exports.createConversation = async (req, res) => {
  try {
    const { folderId, title, initialText } = req.body;
    const convoTitle = title || (initialText ? initialText.slice(0, 40) : "New Chat");
    const conversation = new Conversation({
      userId: req.user.id,
      folderId: folderId || undefined,
      title: convoTitle,
      messages: initialText ? [{ role: "user", content: initialText }] : [],
    });
    await conversation.save();
    res.json(conversation);
  } catch (err) {
    console.error("Error creating conversation:", err);
    res.status(500).json({ error: err.message });
  }
};

/** List all conversations for the user (optionally filtered by folder) */
exports.getUserConversations = async (req, res) => {
  try {
    const filter = { userId: req.user.id, archived: false };
    if (req.query.folderId) filter.folderId = req.query.folderId;
    const conversations = await Conversation.find(filter).sort({ updatedAt: -1 });
    res.json(conversations);
  } catch (err) {
    console.error("Error fetching conversations:", err);
    res.status(500).json({ error: err.message });
  }
};

/** Get all messages for a conversation */
exports.getConversationMessages = async (req, res) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id, userId: req.user.id
    });
    if (!conversation) return res.status(404).json({ error: "Conversation not found or access denied" });
    res.json(conversation.messages);
  } catch (err) {
    console.error("Error fetching messages:", err);
    res.status(500).json({ error: err.message });
  }
};

/** Add a new user message and (optionally) AI reply */
exports.addUserMessage = async (req, res) => {
  try {
    const { conversationId, message } = req.body;
    let userId = req.user?.id || req.session.user?._id;

    // Fallback: If no userId, try to find demo user
    if (!userId) {
      const demoUser = await User.findOne({ email: "demo@uniai.local" });
      if (demoUser) {
        userId = demoUser._id;
        req.session.user = { _id: demoUser._id, email: demoUser.email };
        req.session.save();
      } else {
        return res.status(401).json({ error: "Unauthorized - no user session" });
      }
    }

    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }

    let conversation;
    let isNewConversation = false;

    // If conversationId is null or "new", create a new conversation
    if (!conversationId || conversationId === "new") {
      isNewConversation = true;
      conversation = new Conversation({
        userId,
        title: message.length > 50 ? message.substring(0, 50) + "..." : message,
        messages: [{ role: "user", content: message }],
      });
      await conversation.save();
    } else {
      conversation = await Conversation.findOne({ _id: conversationId, userId });
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      conversation.messages.push({ role: "user", content: message });
      await conversation.save();
    }

    res.json({
      success: true,
      conversationId: conversation._id,
      title: conversation.title,
      isNewConversation,
    });
  } catch (error) {
    console.error("Error adding user message:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/** Rename a conversation */
exports.renameConversation = async (req, res) => {
  try {
    const { title, folderId } = req.body;
    const update = {};
    if (title) update.title = title;
    if (folderId) update.folderId = folderId;
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      update,
      { new: true }
    );
    if (!conversation) return res.status(404).json({ error: "Conversation not found or access denied" });
    res.json(conversation);
  } catch (err) {
    console.error("Error renaming/moving conversation:", err);
    res.status(500).json({ error: err.message });
  }
};

/** Delete a conversation */
exports.deleteConversation = async (req, res) => {
  try {
    const conversation = await Conversation.findOne({ _id: req.params.id, userId: req.user.id });
    if (!conversation) return res.status(404).json({ error: "Conversation not found or access denied" });
    await conversation.deleteOne();
    res.json({ success: true });
  } catch (err) {
    console.error("Error deleting conversation:", err);
    res.status(500).json({ error: err.message });
  }
};
