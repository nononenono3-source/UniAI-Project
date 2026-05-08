const axios = require("axios");

async function callMistral(prompt, model = process.env.MISTRAL_MODEL || "mistral-small-latest") {
  const key = process.env.MISTRAL_KEY;
  if (!key) throw new Error("MISTRAL_KEY missing");

  try {
    const response = await axios.post(
      "https://api.mistral.ai/v1/chat/completions",
      {
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      },
      {
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
      }
    );
    return response.data?.choices?.[0]?.message?.content?.trim() || "";
  } catch (error) {
    throw new Error(`Mistral API error: ${error.response?.data?.error || error.message || error.toString()}`);
  }
}

module.exports = { callMistral };
