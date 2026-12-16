
const { GoogleGenAI } = require("@google/genai");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

// Initialize Gemini
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Models listed in your Gemini documentation.
// The order determines which model is tried first.
const GEMINI_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite"
];

// Wait helper
const wait = (milliseconds) => {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
};

// Identify temporary or model availability errors
const isTemporaryError = (error) => {
    const message = String(error.message || "").toLowerCase();

    return (
        error.status === 503 ||
        error.code === 503 ||
        message.includes("high demand") ||
        message.includes("unavailable") ||
        message.includes("overloaded") ||
        message.includes("temporarily")
    );
};

// Identify errors indicating that a model is unavailable
const isModelUnavailableError = (error) => {
    const message = String(error.message || "").toLowerCase();

    return (
        error.status === 404 ||
        message.includes("not found") ||
        message.includes("not supported") ||
        message.includes("unknown model")
    );
};

// Generate explanation using fallback models
const generateWithFallback = async (prompt) => {

    let lastError = null;

    for (const model of GEMINI_MODELS) {

        try {
            console.log(`Trying Gemini model: ${model}`);

            const response = await ai.models.generateContent({
                model,
                contents: prompt
            });

            if (response?.text) {
                console.log(`Voice Tutor succeeded using: ${model}`);
                return response;
            }

            throw new Error("Gemini returned an empty response.");

        } catch (error) {

            lastError = error;

            console.error(
                `Model ${model} failed:`,
                error.message
            );

            // Wait briefly before trying another model
            if (isTemporaryError(error)) {
                console.log("Model is temporarily busy. Trying fallback...");
                await wait(2000);
                continue;
            }

            // Try another model if this model is unavailable
            if (isModelUnavailableError(error)) {
                console.log("Model unavailable. Trying fallback...");
                continue;
            }

            // Stop for other errors such as authentication problems
            throw error;
        }
    }

    throw lastError || new Error(
        "All configured Gemini models are unavailable."
    );
};

// Main Voice Tutor controller
const explainTopic = async (req, res) => {

    try {

        // Check API key
        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({
                success: false,
                message: "Gemini API key is missing. Check your Backend .env file."
            });
        }

        const {
            topic,
            studyMaterial = "",
            level = "Simple",
            followUpQuestion = ""
        } = req.body || {};

        // Validate topic
        if (
            typeof topic !== "string" ||
            !topic.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a topic to explain."
            });
        }

        // Validate explanation level
        const allowedLevels = [
            "Beginner",
            "Simple",
            "Detailed",
            "Exam Preparation"
        ];

        const selectedLevel = allowedLevels.includes(level)
            ? level
            : "Simple";

        // Validate study material and follow-up
        const material =
            typeof studyMaterial === "string"
                ? studyMaterial.trim()
                : "";

        const question =
            typeof followUpQuestion === "string"
                ? followUpQuestion.trim()
                : "";

        // Build teaching prompt
        const prompt = `
You are StudyMate AI Voice Tutor, a friendly personal
learning assistant for university students.

Your job is to explain topics clearly and help students
understand their study material.

TOPIC:
${topic.trim()}

STUDY MATERIAL:
${material || "No additional study material supplied."}

EXPLANATION LEVEL:
${selectedLevel}

FOLLOW-UP QUESTION:
${question || "No follow-up question."}

TEACHING INSTRUCTIONS:

1. Start with a simple definition.
2. Explain the concept step by step.
3. Use simple English appropriate for the selected level.
4. Give practical examples where useful.
5. Explain difficult words and technical terms.
6. For programming topics, include short code examples.
7. Explain code examples in an understandable way.
8. For Exam Preparation, highlight important exam points.
9. Answer follow-up questions using the supplied topic
   and study material as context.
10. Use clear headings and short paragraphs.
11. Do not invent facts.
12. If the study material is unclear, explain what is missing.

Make the explanation friendly, educational and useful
for a university student.
        `;

        // Generate response with model fallback
        const response = await generateWithFallback(prompt);

        const answer = response.text;

        if (!answer) {
            throw new Error(
                "Gemini returned an empty explanation."
            );
        }

        // Successful response
        return res.status(200).json({
            success: true,
            topic: topic.trim(),
            level: selectedLevel,
            answer
        });

    } catch (error) {

        console.error(
            "========== VOICE TUTOR ERROR =========="
        );

        console.error("Message:", error.message);
        console.error("Status:", error.status);
        console.error("Code:", error.code);

        console.error(
            "========================================"
        );

        const isUnavailable = isTemporaryError(error);

        return res.status(isUnavailable ? 503 : 500).json({

            success: false,

            message: isUnavailable
                ? "Our AI tutor is temporarily busy. We tried the available fallback models. Please try again shortly."
                : "The AI Voice Tutor could not explain this topic.",

            error: error.message || "Unknown Gemini API error"
        });
    }
};

module.exports = {
    explainTopic
};
