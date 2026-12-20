const { GoogleGenerativeAI } = require('@google/generative-ai')
const client = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null

async function generateText(prompt) {
  if (!client) throw new Error('Gemini is not configured')
  for (const model of ['gemini-3.1-flash-lite','gemini-flash-latest']) {
    try {
      const generator = client.getGenerativeModel({model}, {timeout:8000})
      const result = await generator.generateContent(prompt)
      return result.response.text()
    } catch {
      console.warn('Gemini request unavailable',model)
    }
  }
  throw new Error('Gemini unavailable')
}
module.exports = {generateText}
