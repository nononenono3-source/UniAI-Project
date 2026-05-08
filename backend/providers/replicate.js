const Replicate = require("replicate");
const replicate = new Replicate(); // automatically reads process.env.REPLICATE_API_TOKEN

async function callReplicate(prompt, model = process.env.REPLICATE_MODEL || "meta/meta-llama-3-70b-instruct") {
  if (!process.env.REPLICATE_API_TOKEN) throw new Error("REPLICATE_API_TOKEN missing");

  try {
    const output = await replicate.run(model, { input: { prompt } });
    return Array.isArray(output) ? output.join("\n") : String(output || "");
  } catch (error) {
    throw new Error(`Replicate API error: ${error.message || error.toString()}`);
  }
}

module.exports = { callReplicate };
