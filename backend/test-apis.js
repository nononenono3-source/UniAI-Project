require('dotenv').config({ path: './.env' });
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const OpenAI = require('openai');

(async () => {
  // 1. Test OpenAI
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: "Say hello" }]
    });
    console.log("✅ OpenAI Response:", completion.choices[0].message.content);
  } catch (err) {
    console.error("❌ OpenAI Error:", err.message);
  }

  // 2. Test Gemini
  try {
    const geminiRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=" + process.env.GEMINI_API_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Say hello" }] }] })
    });
    const geminiData = await geminiRes.json();
    console.log("✅ Gemini Response:", JSON.stringify(geminiData));
  } catch (err) {
    console.error("❌ Gemini Error:", err.message);
  }

  // 3. Test Perplexity
  try {
    const perplexityRes = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-2-70b-chat",
        messages: [{ role: "user", content: "Say hello" }]
      })
    });
    const perplexityData = await perplexityRes.json();
    console.log("✅ Perplexity Response:", JSON.stringify(perplexityData));
  } catch (err) {
    console.error("❌ Perplexity Error:", err.message);
  }
})();
