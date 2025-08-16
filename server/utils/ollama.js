const axios = require('axios');
const logger = require('./logger'); // Adjust path as needed

const OLLAMA_API_URL = process.env.OLLAMA_API_URL || 'http://localhost:11434';

async function getOllamaResponse(prompt, model = process.env.OLLAMA_MODEL || 'elixpo/llamamedicine:latest') {
  try {
    const response = await axios.post(`${OLLAMA_API_URL}/api/generate`, {
      model: model,
      prompt: prompt,
      stream: false
    }, { timeout: 30000 });

    if (!response.data || !response.data.response) {
      throw new Error("Invalid Ollama API response structure");
    }
    return response.data.response;
  } catch (error) {
    logger.error(`Ollama API error: ${error.message}, Status: ${error.response?.status}, Data: ${JSON.stringify(error.response?.data)}`);
    return "Sorry, I couldn't process your request.";
  }
}

module.exports = { getOllamaResponse };