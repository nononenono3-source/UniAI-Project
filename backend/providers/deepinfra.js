const axios = require("axios");

async function callDeepInfra(prompt, model = process.env.DEEPINFRA_MODEL || "meta-llama/Meta-Llama-3-8B-Instruct") {
  const key = process.env.DEEPINFRA_KEY;
  if (!key) throw new Error("DEEPINFRA_KEY missing");

  try {
    const response = await axios.post(
      "https://api.deepinfra.com/v1/openai/chat/completions",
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
    throw new Error(`DeepInfra API error: ${error.response?.data?.error || error.message || error.toString()}`);
  }
}

module.exports = { callDeepInfra };
