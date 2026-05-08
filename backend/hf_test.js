const axios = require("axios");

async function testHF() {
  const token = "HF_TOKEN_PLACEHOLDER";
  const model = "mistralai/Mistral-7B-Instruct-v0.2:featherless-ai";
  const prompt = "What is the capital of France?";

  try {
    const resp = await axios.post(
      "https://router.huggingface.co/v1/chat/completions",
      {
        model,
        messages: [{ role: "user", content: prompt }],
      },
      { headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } }
    );
    console.log("Response:", resp.data.choices[0].message.content);
  } catch (error) {
    console.error("Error:", error.response?.data || error.message);
  }
}

testHF();
