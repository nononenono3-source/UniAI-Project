// backend/services/lm/aiClients.js

const { Configuration, OpenAIApi } = require("openai");
const axios = require("axios"); // For HTTP calls for Gemini, Perplexity, etc.

// OpenAI setup
const openaiConfig = new Configuration({
  apiKey: process.env.OPENAI_API_KEY,
});
const openai = new OpenAIApi(openaiConfig);

async function queryOpenAI(prompt) {
  if (!prompt) throw new Error("Prompt is required");

  const response = await openai.createChatCompletion({
    model: "gpt-3.5-turbo",
    messages: [{ role: "user", content: prompt }],
  });
  return response.data.choices[0].message.content;
}

// Gemini sample (stub: replace with actual API details)
async function queryGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error("Gemini API key missing");

  // Example POST request, replace url and headers as per official Gemini docs
  const response = await axios.post("https://api.gemini.example/v1/chat/completions", 
    {
      prompt, 
      model: "gemini-1"
    },
    {
      headers: { "Authorization": `Bearer ${process.env.GEMINI_API_KEY}` }
    }
  );

  // Assume response.data.answer contains text output
  return response.data.answer || "No Gemini answer received";
}

// Perplexity sample (stub: replace with actual API details)
async function queryPerplexity(prompt) {
  if (!process.env.PERPLEXITY_API_KEY) throw new Error("Perplexity API key missing");

  // Example GET request - adjust according to API documentation
  const response = await axios.get("https://api.perplexity.ai/v1/query", {
    params: { q: prompt },
    headers: { "x-api-key": process.env.PERPLEXITY_API_KEY }
  });

  // Assume response.data.answer contains the result
  return response.data.answer || "No Perplexity answer received";
}

module.exports = {
  queryOpenAI,
  queryGemini,
  queryPerplexity,
};
