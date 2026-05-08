require('dotenv').config();
const axios = require('axios');
const fetch = require('node-fetch');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PERPLEXITY_API_KEY = process.env.PERPLEXITY_API_KEY;

// Test OpenAI key
async function testOpenAI() {
  if (!OPENAI_API_KEY) {
    console.log("OpenAI API key missing");
    return;
  }
  try {
    const resp = await axios.post("https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: "Hello" }]
      },
      { headers: { Authorization: `Bearer ${OPENAI_API_KEY}` } }
    );
    if (resp.data.choices && resp.data.choices.length > 0) {
      console.log("OpenAI key is valid");
    } else {
      console.log("OpenAI key response not valid");
    }
  } catch (e) {
    console.error("OpenAI key test failed:", e.response?.data || e.message);
  }
}

// Test Gemini key
async function testGemini() {
  if (!GEMINI_API_KEY) {
    console.log("Gemini API key missing");
    return;
  }
  try {
    const payload = { contents: [{ text: "Hello" }] };
    const resp = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${GEMINI_API_KEY}`,
      payload,
      { headers: { "Content-Type": "application/json" } }
    );
    if (resp.data?.candidates?.length > 0) {
      console.log("Gemini key is valid");
    } else {
      console.log("Gemini key response not valid");
    }
  } catch (e) {
    console.error("Gemini key test failed:", e.response?.data || e.message);
  }
}

// Test Perplexity key
async function testPerplexity() {
  if (!PERPLEXITY_API_KEY) {
    console.log("Perplexity API key missing");
    return;
  }
  try {
    const payload = { model: "sonar-large", messages: [{ role: "user", content: "Hello" }] };
    const resp = await axios.post("https://api.perplexity.ai/v1/chat/completions", payload, {
      headers: {
        Authorization: `Bearer ${PERPLEXITY_API_KEY}`,
        "Content-Type": "application/json",
      },
    });
    if (resp.data?.answer) {
      console.log("Perplexity key is valid");
    } else {
      console.log("Perplexity key response not valid");
    }
  } catch (e) {
    console.error("Perplexity key test failed:", e.response?.data || e.message);
  }
}

// Test Ollama local server
async function testOllama() {
  try {
    const resp = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "llama2", prompt: "Hello" }),
    });
    const data = await resp.json();
    if (data?.response) {
      console.log("Ollama local server is reachable");
    } else {
      console.log("Ollama responded but no proper data");
    }
  } catch (e) {
    console.error("Ollama test failed:", e.message);
  }
}

async function main() {
  console.log("Testing OpenAI key...");
  await testOpenAI();
  console.log("\nTesting Gemini key...");
  await testGemini();
  console.log("\nTesting Perplexity key...");
  await testPerplexity();
  console.log("\nTesting Ollama (local)...");
  await testOllama();
}

main();
