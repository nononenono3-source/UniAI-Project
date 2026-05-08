const axios = require("axios");

async function callHF(prompt, model = process.env.HF_MODEL || "mistralai/Mistral-7B-Instruct-v0.2") {
  const key = process.env.HF_TOKEN;
  if (!key) throw new Error("HF_TOKEN missing");

  try {
    const resp = await axios.post(
      `https://api-inference.huggingface.co/models/${model}`,
      { inputs: prompt },
      { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } }
    );

    const out = resp.data;

    if (Array.isArray(out) && out[0]?.generated_text) return out[0].generated_text.trim();
    if (typeof out === "string") return out.trim();

    return JSON.stringify(out); // fallback for unknown shapes
  } catch (error) {
    throw new Error(`Hugging Face API error: ${error.response?.data?.error || error.message || error.toString()}`);
  }
}

module.exports = { callHF };
