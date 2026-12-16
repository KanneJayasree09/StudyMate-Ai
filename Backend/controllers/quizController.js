
const { GoogleGenAI } = require("@google/genai");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

if (!process.env.GEMINI_API_KEY) {
    console.error("ERROR: GEMINI_API_KEY is missing from Backend/.env");
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Remember recent questions to help avoid repeats.
const usedQuestions = new Map();

const shuffleQuestions = (questions) => {
    const shuffled = [...questions];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
};

const normalizeQuestion = (question) =>
    question.trim().toLowerCase().replace(/\s+/g, " ");

const generateQuiz = async (req, res) => {
    try {
        const { topic, difficulty = "easy", numberOfQuestions = 10 } = req.body;

        // Validate topic
        if (!topic || typeof topic !== "string" || !topic.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a quiz topic."
            });
        }

        // Validate difficulty
        const selectedDifficulty = ["easy", "medium", "hard"].includes(
            String(difficulty).toLowerCase()
        )
            ? String(difficulty).toLowerCase()
            : "easy";

        // This quiz generator creates exactly 10 questions.
        const requestedCount = Number(numberOfQuestions);

        if (
            numberOfQuestions !== undefined &&
            (!Number.isInteger(requestedCount) || requestedCount !== 10)
        ) {
            return res.status(400).json({
                success: false,
                message: "The quiz must contain exactly 10 questions."
            });
        }

        const cleanTopic = topic.trim().slice(0, 150);
        const sessionKey = `${cleanTopic.toLowerCase()}-${selectedDifficulty}`;

        if (!usedQuestions.has(sessionKey)) {
            usedQuestions.set(sessionKey, new Set());
        }

        const previousQuestions = usedQuestions.get(sessionKey);

        const previousQuestionList = [...previousQuestions].slice(-50);

        const prompt = `
You are StudyMate AI, an expert quiz creator.

Create exactly 10 multiple-choice quiz questions.

TOPIC: ${cleanTopic}
DIFFICULTY: ${selectedDifficulty}

REQUIREMENTS:
1. Every question must be about the requested topic.
2. Create exactly 10 different questions.
3. Each question must have exactly 4 answer options.
4. Only one option must be correct.
5. The correctAnswer must exactly match one of the options.
6. Include a short, simple-English explanation for each answer.
7. Match the requested difficulty:
   - Easy: basic concepts.
   - Medium: understanding and application.
   - Hard: advanced concepts and problem solving.
8. Do not repeat any of the previous questions listed below.
9. Do not include markdown or text outside the JSON.

PREVIOUS QUESTIONS TO AVOID:
${JSON.stringify(previousQuestionList)}

RETURN THIS JSON FORMAT:
{
  "questions": [
    {
      "question": "Question text",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "correctAnswer": "Option A",
      "explanation": "A simple explanation of why this answer is correct."
    }
  ]
}
`;

        let validQuestions = null;

        // Try twice if Gemini produces invalid or repeated questions.
        for (let attempt = 0; attempt < 2; attempt++) {
            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.8
                }
            });

            let responseText = response.text;

            if (!responseText) {
                throw new Error("Gemini returned an empty quiz response.");
            }

            responseText = responseText
                .replace(/^```json\s*/i, "")
                .replace(/^```\s*/i, "")
                .replace(/\s*```$/, "")
                .trim();

            const parsedResponse = JSON.parse(responseText);
            const questions = parsedResponse.questions;

            if (!Array.isArray(questions) || questions.length !== 10) {
                throw new Error("Gemini did not generate exactly 10 questions.");
            }

            const currentQuestionSet = new Set();
            let isValid = true;

            for (const question of questions) {
                if (
                    !question ||
                    typeof question.question !== "string" ||
                    !question.question.trim() ||
                    !Array.isArray(question.options) ||
                    question.options.length !== 4 ||
                    question.options.some(
                        option => typeof option !== "string" || !option.trim()
                    ) ||
                    typeof question.correctAnswer !== "string" ||
                    !question.options.includes(question.correctAnswer) ||
                    typeof question.explanation !== "string" ||
                    !question.explanation.trim()
                ) {
                    isValid = false;
                    break;
                }

                const normalized = normalizeQuestion(question.question);

                if (
                    currentQuestionSet.has(normalized) ||
                    previousQuestions.has(normalized)
                ) {
                    isValid = false;
                    break;
                }

                currentQuestionSet.add(normalized);
            }

            if (isValid) {
                validQuestions = questions;
                break;
            }
        }

        if (!validQuestions) {
            return res.status(502).json({
                success: false,
                message: "AI generated repeated or invalid questions. Please try again."
            });
        }

        // Remember the questions generated for this topic and difficulty.
        validQuestions.forEach(question => {
            previousQuestions.add(normalizeQuestion(question.question));
        });

        // Keep memory limited.
        while (previousQuestions.size > 100) {
            const oldestQuestion = previousQuestions.values().next().value;
            previousQuestions.delete(oldestQuestion);
        }

        return res.status(200).json({
            success: true,
            topic: cleanTopic,
            difficulty: selectedDifficulty,
            totalQuestions: 10,
            questions: shuffleQuestions(validQuestions)
        });

    } catch (error) {
        console.error("========== QUIZ GENERATION ERROR ==========");
        console.error(error);
        console.error("===========================================");

        return res.status(500).json({
            success: false,
            message: "StudyMate AI could not generate the quiz. Please try again.",
            error: error.message || "Unknown Gemini API error"
        });
    }
};

module.exports = {
    generateQuiz
};
