// backend/routes/ollamaRoutes.js
const express = require("express");
const { queryOllama } = require("../services/llm/ollamaClient");

const router = express.Router();

router.post("/query", async (req, res) => {
  try {
    const { prompt, model } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const response = await queryOllama(model || "llama3.2:3b", prompt);
    res.json({ success: true, response });
  } catch (err) {
    res.status(500).json({ error: "Failed to query Ollama", details: err.message });
  }
});

module.exports = router;
