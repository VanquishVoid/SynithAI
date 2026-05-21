const { GoogleGenerativeAI } = require("@google/generative-ai");

// Check if API key is present
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("⚠️ GEMINI_API_KEY is not defined in the environment variables.");
}

const genAI = new GoogleGenerativeAI(apiKey || "");

/**
 * Generates text using the gemini-2.5-flash model with a gemini-2.5-flash-lite fallback.
 * @param {string} prompt - The prompt to send to Gemini.
 * @returns {Promise<string>} The generated text.
 */
async function generateText(prompt) {
  if (!apiKey) {
    throw new Error("Gemini API key is not configured.");
  }
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (error) {
    console.warn("Primary Gemini model (gemini-2.5-flash) failed or busy. Attempting fallback to gemini-2.5-flash-lite...", error.message || error);
    try {
      const fallbackModel = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });
      const result = await fallbackModel.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (fallbackError) {
      console.error("Gemini fallback model also failed:", fallbackError.message || fallbackError);
      throw error; // throw original error
    }
  }
}

module.exports = {
  generateText,
};
