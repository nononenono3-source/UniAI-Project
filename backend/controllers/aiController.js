const axios = require("axios");
const fetch = require("node-fetch");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { callGroqLlama3 } = require("../providers/groq"); // Groq LLaMA 3 only

// Environment variables
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const MOCK_AI = process.env.MOCK_AI === "true";
const JWT_SECRET = process.env.JWT_SECRET || "supersecretkey";
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "refreshsecret";

// --- Auth Controllers ---

async function signupUser(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, error: "Email and password required" });

    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ success: false, error: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    user = new User({ email, password: hashedPassword });
    await user.save();

    res.json({ success: true, message: "Signup successful. Please log in." });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

async function loginUser(req, res) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        redirect: "/signup",
        error: "No account found. Please create one.",
      });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(400).json({ success: false, error: "Invalid password" });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "1h" });
    const refreshToken = jwt.sign({ id: user._id }, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    res.json({
      success: true,
      token,
      refreshToken,
      user: { id: user._id, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

async function refreshToken(req, res) {
  try {
    const { token } = req.body;
    if (!token) return res.status(401).json({ success: false, error: "Refresh token required" });

    jwt.verify(token, JWT_REFRESH_SECRET, (err, decoded) => {
      if (err) return res.status(403).json({ success: false, error: "Invalid refresh token" });

      const accessToken = jwt.sign({ id: decoded.id }, JWT_SECRET, { expiresIn: "1h" });
      res.json({ success: true, token: accessToken });
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// --- Unified single provider integration ---
async function callNewProviders(prompt) {
  const responses = [];

  if (process.env.GROQ_API_KEY) {
    try {
      const groqResp = await callGroqLlama3(prompt);
      responses.push({ model: "Groq LLaMA 3", text: groqResp });
    } catch (e) {
      responses.push({ model: "Groq LLaMA 3", text: `❌ ${e.message}` });
    }
  }

  return responses;
}

// --- Merge logic simplified (single provider) ---
async function mergeResponsesUsingOpenAI(responses, originalPrompt = "") {
  const filtered = responses
    .map(r => ({ model: r.model, text: (r.text || "").trim() }))
    .filter(r => r.text && !r.text.startsWith("❌") && !r.text.startsWith("Mocked"))
    .filter(r => r.text.length > 0)
    .filter(r => r.text.trim() !== (originalPrompt || "").trim());

  console.log("Filtered responses for merging:", filtered);

  if (filtered.length === 0) return null;

  // Since only one response, return text directly
  return filtered[0].text;
}

// --- Main Controller functions ---
async function getAIResponse(req) {
  const prompt = req.body.query || req.body.prompt || req.body.message;
  if (!prompt || !prompt.trim()) throw new Error("Empty prompt");

  const newProviderResponses = await callNewProviders(prompt);
  const merged = await mergeResponsesUsingOpenAI(newProviderResponses, prompt);

  return {
    mergedAnswer: merged || "No valid AI responses.",
    responses: newProviderResponses.reduce((acc, cur) => {
      acc[cur.model] = cur.text;
      return acc;
    }, {}),
  };
}

async function streamAI(query, onChunk) {
  onChunk({ type: "status", message: "Starting AI queries..." });

  const tasks = [
    process.env.GROQ_API_KEY
      ? callGroqLlama3(query).then(text => ({ model: "Groq LLaMA 3", text })).catch(err => ({ model: "Groq LLaMA 3", error: err.message }))
      : Promise.resolve(null),
  ];

  tasks.forEach(task =>
    task.then(result => {
      if (!result) return;
      if (result.error) {
        onChunk({ type: "error", model: result.model, message: result.error });
      } else {
        onChunk({ type: "partial", model: result.model, text: result.text });
      }
    })
  );

  const results = (await Promise.all(tasks)).filter(r => r !== null);
  onChunk({ type: "status", message: "Merging responses..." });

  const okResults = results.filter(r => !r.error).map(({ model, text }) => ({ model, text }));
  const merged = await mergeResponsesUsingOpenAI(okResults, query);

  if (merged) {
    onChunk({ type: "merged", text: merged });
    onChunk({ type: "final", text: merged });
  } else {
    onChunk({ type: "error", message: "Failed to merge responses." });
  }
}

module.exports = {
  signupUser,
  loginUser,
  refreshToken,
  getAIResponse,
  streamAI,
};
