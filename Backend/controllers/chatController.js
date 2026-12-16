
const { GoogleGenAI } = require("@google/genai");
const path = require("path");
require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

// Check API key
if (!process.env.GEMINI_API_KEY) {
    console.error("ERROR: GEMINI_API_KEY is missing from Backend/.env");
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Send message to Gemini AI
const sendMessage = async (req, res) => {
    try {
        const { question } = req.body;

        // Validate question
        if (
            !question ||
            typeof question !== "string" ||
            !question.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid question."
            });
        }

        // Generate AI response
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: question.trim(),
            config: {
                systemInstruction: `
                    You are StudyMate AI, a friendly personal
                    study assistant.

                    Your responsibilities:
                    1. Answer students' academic questions.
                    2. Explain difficult topics in simple English.
                    3. Provide examples when necessary.
                    4. Help students prepare for exams.
                    5. Help students understand programming,
                       mathematics, science and technology.
                    6. Summarise information clearly.
                    7. Be polite, friendly and supportive.

                    Keep answers clear, useful and easy to understand.
                `
            }
        });

        const answer = response.text;

        if (!answer) {
            throw new Error("Gemini returned an empty response.");
        }

        // Send successful response
        return res.status(200).json({
            success: true,
            question: question.trim(),
            answer: answer
        });

    } catch (error) {
        // Display actual error in terminal
        console.error("========== GEMINI AI ERROR ==========");
        console.error("Error message:", error.message);
        console.error("Error status:", error.status);
        console.error("Full error:", error);
        console.error("=====================================");

        return res.status(500).json({
            success: false,
            message: "StudyMate AI could not generate an answer. Please try again.",
            error: error.message || "Unknown Gemini API error"
        });
    }
};

module.exports = {
    sendMessage
};
