const express = require("express");
const { getAIResponse } = require("../services/aiService");
const Conversation = require("../models/Conversation");

const router = express.Router();

// Middleware to require login
function requireLogin(req, res, next) {
  if ((req.isAuthenticated && req.isAuthenticated()) || (req.session && req.session.user)) {
    return next();
  }
  return res.status(401).json({ error: "Unauthorized" });
}

// POST /query - start a new chat and get AI answer
router.post("/query", requireLogin, async (req, res) => {
  try {
    const userId = req.user?.id || req.session.user?._id;
    const { query } = req.body;
    if (!query || !query.trim()) {
      return res.status(400).json({ error: "Query is required" });
    }

    // Use new AI service with parallel calling and Gemini judge
    const aiResult = await getAIResponse(query);

    // Generate AI summary for title using Gemini-1.5-Flash
    let summary = query.length > 50 ? query.substring(0, 50) + "..." : query;
    try {
      const axios = require('axios');
      const summaryResponse = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          contents: [{ parts: [{ text: `Summarize this query in 3-5 words maximum: "${query}"` }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 20,
          },
        },
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );
      const aiSummary = summaryResponse.data.candidates[0].content.parts[0].text.trim();
      if (aiSummary && aiSummary.length > 0 && aiSummary.length < 50) {
        summary = aiSummary;
      }
    } catch (summaryError) {
      console.log('Summary generation failed, using query as title:', summaryError.message);
    }

    // Save chat to Conversation model
    const chat = await Conversation.create({
      userId,
      title: summary,
      messages: [
        { role: "user", content: query },
        { role: "ai", content: aiResult.mergedAnswer || "No AI answer available." },
      ],
    });

    res.json({
      response: aiResult.mergedAnswer,
      conversationId: chat._id,
      title: chat.title,
      isNewConversation: true,
      selectedProvider: aiResult.selectedProvider,
      allResponses: aiResult.allResponses,
      errors: aiResult.errors,
    });
  } catch (err) {
    console.error("Error in /query:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /:chatId/message - continue conversation in existing chat
router.post("/:chatId/message", requireLogin, async (req, res) => {
  try {
    const userId = req.user?.id || req.session.user?._id;
    const { chatId } = req.params;
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: "Message is required" });
    }

    const chat = await Conversation.findOne({ _id: chatId, userId });
    if (!chat) {
      return res.status(404).json({ error: "Chat not found" });
    }

    chat.messages.push({ role: "user", content: message });

    // Use new AI service with parallel calling and Gemini judge
    const aiResult = await getAIResponse(message);

    chat.messages.push({ role: "ai", content: aiResult.mergedAnswer || "No AI answer available." });
    chat.updatedAt = new Date();
    await chat.save();

    res.json({
      response: aiResult.mergedAnswer,
      conversationId: chat._id,
      title: chat.title,
      selectedProvider: aiResult.selectedProvider,
      allResponses: aiResult.allResponses,
      errors: aiResult.errors,
    });
  } catch (err) {
    console.error("Error in /:chatId/message:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET /history - get recent chat histories for user
router.get("/history", requireLogin, async (req, res) => {
  try {
    const userId = req.user?.id || req.session.user?._id;
    const conversations = await Conversation.find({ userId, archived: false }).sort({ updatedAt: -1 }).limit(20).lean();
    res.json({ histories: conversations });
  } catch (err) {
    console.error("Error fetching histories:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET /stream - stream AI responses via server-sent events (SSE)
// Note: Streaming disabled for new parallel AI architecture. Use /query endpoint instead.
router.get("/stream", requireLogin, async (req, res) => {
  return res.status(501).json({ error: "Streaming not supported in new AI architecture. Use /query endpoint." });
});

module.exports = router;
