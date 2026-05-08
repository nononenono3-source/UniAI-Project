// backend/services/llm/ollamaClient.js
const fetch = require("node-fetch");

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";

async function queryOllama(model = "llama3.2:3b", prompt = "") {
  try {
    const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false
      })
    });

    if (!res.ok) {
      throw new Error(`Ollama error ${res.status}`);
    }

    const data = await res.json();
    return data.response || "";
  } catch (err) {
    console.error("Ollama client error:", err.message);
    throw err;
  }
}

module.exports = { queryOllama };
