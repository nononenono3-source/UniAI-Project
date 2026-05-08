const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "ai"], required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

const ConversationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  folderId: { type: mongoose.Schema.Types.ObjectId, ref: "Folder" },
  title: { type: String, default: "New Chat", required: true },
  messages: [messageSchema], // Store messages here, not separate Message model
  archived: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model("Conversation", ConversationSchema);
