// backend/services/aiService.js
// AI Service Layer with Parallel Calling and Gemini Judge
const axios = require('axios');

// ------------------------------
// AI Provider Functions
// ------------------------------

/**
 * Call Groq API (Llama 3.3)
 */
async function callGroq(query) {
  try {
    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: query }],
        temperature: 0.7,
        max_tokens: 1024,
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data.choices[0].message.content;
  } catch (error) {
    console.error('Groq API Error:', error.message);
    throw new Error('Groq API failed');
  }
}

/**
 * Call Gemini API (Gemini 1.5 Flash)
 */
async function callGemini(query) {
  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: query }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        },
      },
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
    return response.data.candidates[0].content.parts[0].text;
  } catch (error) {
    console.error('Gemini API Error:', error.message);
    if (error.response && error.response.status === 404) {
      console.error('Gemini 404: Model may not be available or API key is invalid');
    }
    throw new Error('Gemini API failed');
  }
}

/**
 * Call Ollama API (Qwen 2.5 3B - Local)
 * 5-second timeout for 4GB VRAM constraint
 */
async function callOllama(query) {
  try {
    const response = await axios.post(
      'http://localhost:11434/api/generate',
      {
        model: 'qwen2.5:3b',
        prompt: query,
        stream: false,
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000, // 5-second timeout
      }
    );
    return response.data.response;
  } catch (error) {
    console.error('Ollama API Error:', error.message);
    throw new Error('Ollama API failed or timed out');
  }
}

/**
 * Gemini Judge Function
 * Evaluates responses from multiple AI providers and selects the best one
 */
async function geminiJudge(query, responses) {
  try {
    const judgePrompt = `
You are an AI judge. Evaluate the following responses to this query: "${query}"

Responses:
${Object.entries(responses).map(([provider, response]) => `${provider}: ${response}`).join('\n\n')}

Respond with ONLY the name of the best provider (Groq, Gemini, or Ollama). Choose the one with the most accurate, helpful, and well-structured response.
`;

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: judgePrompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 50,
        },
      },
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );

    const judgeDecision = response.data.candidates[0].content.parts[0].text.trim().toLowerCase();

    // Map judge decision to provider name
    const providerMap = {
      'groq': 'Groq',
      'gemini': 'Gemini',
      'ollama': 'Ollama',
    };

    const selectedProvider = providerMap[judgeDecision] || 'Groq'; // Default to Groq if unclear
    return selectedProvider;
  } catch (error) {
    console.error('Gemini Judge Error:', error.message);
    // Fallback: return Groq as default (more reliable than Gemini)
    return 'Groq';
  }
}

/**
 * Main AI Orchestrator
 * Calls all providers in parallel and uses Gemini to select the best response
 */
async function getAIResponse(query) {
  try {
    // Call all providers in parallel using Promise.allSettled
    const providers = {
      Groq: callGroq,
      Gemini: callGemini,
      Ollama: callOllama,
    };

    const results = await Promise.allSettled(
      Object.entries(providers).map(([name, fn]) => fn(query))
    );

    const responses = {};
    const errors = {};

    results.forEach((result, index) => {
      const providerName = Object.keys(providers)[index];
      if (result.status === 'fulfilled') {
        responses[providerName] = result.value;
      } else {
        errors[providerName] = result.reason?.message || 'Unknown error';
      }
    });

    // If no successful responses, throw error
    if (Object.keys(responses).length === 0) {
      throw new Error('All AI providers failed');
    }

    // Use Gemini to judge the best response
    let selectedProvider = 'Groq'; // Default fallback
    let selectedResponse = responses.Groq || Object.values(responses)[0];

    try {
      selectedProvider = await geminiJudge(query, responses);
      if (responses[selectedProvider]) {
        selectedResponse = responses[selectedProvider];
      } else {
        // Fallback to Groq if judge selection is invalid
        selectedProvider = 'Groq';
        selectedResponse = responses.Groq || Object.values(responses)[0];
      }
    } catch (judgeError) {
      console.error('Gemini Judge failed, using Groq fallback:', judgeError.message);
      selectedProvider = 'Groq';
      selectedResponse = responses.Groq || Object.values(responses)[0];
    }

    // Ensure we have a valid response
    if (!selectedResponse || !selectedResponse.trim()) {
      throw new Error('Selected response is empty');
    }

    return {
      mergedAnswer: selectedResponse,
      selectedProvider,
      allResponses: responses,
      errors,
    };
  } catch (error) {
    console.error('AI Orchestrator Error:', error.message);
    throw error;
  }
}

module.exports = {
  getAIResponse,
  callGroq,
  callGemini,
  callOllama,
  geminiJudge,
};
