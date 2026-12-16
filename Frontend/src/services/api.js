
const API_BASE_URL = "/api";

// Check backend connection
export const checkBackend = async () => {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Backend connection failed."
            );
        }

        return data;

    } catch (error) {
        console.error("Backend API Error:", error);
        throw error;
    }
};

// Generate exactly 10 quiz questions using Gemini AI
export const generateQuiz = async (
    topic,
    difficulty = "easy"
) => {
    try {
        // Validate topic
        if (!topic || typeof topic !== "string" || !topic.trim()) {
            throw new Error("Please enter a valid quiz topic.");
        }

        // Validate difficulty
        const validDifficulties = ["easy", "medium", "hard"];
        const selectedDifficulty = difficulty.toLowerCase();

        if (!validDifficulties.includes(selectedDifficulty)) {
            throw new Error(
                "Difficulty must be Easy, Medium, or Hard."
            );
        }

        // Send request to backend
        const response = await fetch(`${API_BASE_URL}/quiz`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                topic: topic.trim(),
                difficulty: selectedDifficulty,
                numberOfQuestions: 10,
            }),
        });

        const data = await response.json();

        // Handle backend errors
        if (!response.ok) {
            throw new Error(
                data.message || "Failed to generate quiz questions."
            );
        }

        // Validate response
        if (
            !data.success ||
            !Array.isArray(data.questions) ||
            data.questions.length !== 10
        ) {
            throw new Error(
                "Invalid quiz response. Expected exactly 10 questions."
            );
        }

        // Validate each question
        data.questions.forEach((question, index) => {
            if (
                !question.question ||
                !Array.isArray(question.options) ||
                question.options.length !== 4 ||
                !question.options.includes(question.correctAnswer) ||
                !question.explanation
            ) {
                throw new Error(
                    `Question ${index + 1} has invalid data. Please generate the quiz again.`
                );
            }
        });

        return data;

    } catch (error) {
        console.error("Quiz API Error:", error);
        throw error;
    }
};
