
import { useState, useRef, useEffect } from "react";
import "./VoiceTutor.css";

function VoiceTutor({ user, onBack }) {
    const [topic, setTopic] = useState("");
    const [studyMaterial, setStudyMaterial] = useState("");
    const [level, setLevel] = useState("Simple");

    const [answer, setAnswer] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [speaking, setSpeaking] = useState(false);
    const [paused, setPaused] = useState(false);
    const [listening, setListening] = useState(false);

    const [followUp, setFollowUp] = useState("");

    const recognitionRef = useRef(null);

    // Clean up speech and microphone when leaving the page
    useEffect(() => {
        return () => {
            window.speechSynthesis?.cancel();

            if (recognitionRef.current) {
                recognitionRef.current.onend = null;
                recognitionRef.current.stop();
                recognitionRef.current = null;
            }
        };
    }, []);

    // Generate an explanation using the backend API
    const generateExplanation = async (question = "") => {
        if (!topic.trim()) {
            setError("Please enter a topic first.");
            return;
        }

        if (question && !question.trim()) {
            setError("Please enter a follow-up question.");
            return;
        }

        try {
            setLoading(true);
            setError("");

            // Stop any currently playing explanation
            window.speechSynthesis?.cancel();

            setSpeaking(false);
            setPaused(false);

            // Clear the previous answer only for a new topic request
            if (!question.trim()) {
                setAnswer("");
            }

            const response = await fetch(
                "http://localhost:5000/api/voice-tutor",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        topic: topic.trim(),
                        studyMaterial: studyMaterial.trim(),
                        level,
                        followUpQuestion: question.trim()
                    })
                }
            );

            // Handle non-JSON responses safely
            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error(
                    "The server returned an invalid response. Please try again."
                );
            }

if (!response.ok || !data.success) {
    console.error("Backend Voice Tutor Error:", data);

    throw new Error(
        data.message ||
        "Our AI tutor is temporarily busy. Please try again shortly."
    );
}

            if (!data.answer) {
                throw new Error("The AI returned an empty explanation.");
            }

            setAnswer(data.answer);
            setFollowUp("");
        } catch (err) {
            console.error("Voice Tutor Error:", err);

            setError(
                err.message === "Failed to fetch"
                    ? "Cannot connect to the backend. Please make sure your server is running on port 5000."
                    : err.message || "Something went wrong. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // Play or resume the explanation
    const playExplanation = () => {
        if (!answer) return;

        if (!("speechSynthesis" in window)) {
            setError("Speech playback is not supported in this browser.");
            return;
        }

        setError("");

        if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
            setPaused(false);
            setSpeaking(true);
            return;
        }

        window.speechSynthesis.cancel();

        const speech = new SpeechSynthesisUtterance(answer);

        speech.lang = "en-US";
        speech.rate = 0.9;
        speech.pitch = 1;

        speech.onstart = () => {
            setSpeaking(true);
            setPaused(false);
        };

        speech.onend = () => {
            setSpeaking(false);
            setPaused(false);
        };

        speech.onerror = (event) => {
            setSpeaking(false);
            setPaused(false);

            if (event.error !== "canceled" && event.error !== "interrupted") {
                setError("Unable to play the explanation. Please try again.");
            }
        };

        window.speechSynthesis.speak(speech);
    };

    // Pause the explanation
    const pauseExplanation = () => {
        if (window.speechSynthesis?.speaking) {
            window.speechSynthesis.pause();
            setPaused(true);
        }
    };

    // Stop the explanation
    const stopExplanation = () => {
        window.speechSynthesis?.cancel();

        setSpeaking(false);
        setPaused(false);
    };

    // Start microphone input
    const startListening = () => {
        const SpeechRecognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setError(
                "Voice input is not supported in this browser. Please use Chrome."
            );
            return;
        }

        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }

        setError("");

        const recognition = new SpeechRecognition();

        recognition.lang = "en-US";
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            setListening(true);
        };

        recognition.onresult = (event) => {
            const spokenText = event.results[0][0].transcript;

            setFollowUp(spokenText);
        };

        recognition.onerror = (event) => {
            console.error("Microphone Error:", event.error);

            if (event.error === "not-allowed") {
                setError(
                    "Microphone permission denied. Please allow microphone access in Chrome."
                );
            } else {
                setError(
                    "Microphone error. Please check your microphone and try again."
                );
            }

            setListening(false);
        };

        recognition.onend = () => {
            setListening(false);
            recognitionRef.current = null;
        };

        recognitionRef.current = recognition;

        try {
            recognition.start();
        } catch (err) {
            console.error(err);
            setListening(false);
            setError("Unable to start the microphone. Please try again.");
        }
    };

    // Stop microphone input
    const stopListening = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
            recognitionRef.current = null;
        }

        setListening(false);
    };

    // Submit a follow-up question
    const submitFollowUp = () => {
        if (!followUp.trim()) {
            setError("Please enter a follow-up question.");
            return;
        }

        stopListening();
        generateExplanation(followUp);
    };

    // Start a fresh explanation
    const resetTutor = () => {
        stopExplanation();
        stopListening();

        setTopic("");
        setStudyMaterial("");
        setLevel("Simple");
        setAnswer("");
        setFollowUp("");
        setError("");
    };

    return (
        <div className="voice-tutor-page">

            {/* Header */}
            <div className="voice-tutor-header">

                <button
                    type="button"
                    onClick={onBack}
                    className="voice-back-button"
                >
                    ← Back to Dashboard
                </button>

                <div className="voice-header-content">
                    <div className="voice-header-icon">
                        🎙️
                    </div>

                    <div>
                        <h1>AI Voice Tutor</h1>
                        <p>
                            Your personal AI-powered learning companion
                        </p>
                    </div>
                </div>

            </div>

            {/* Main content */}
            <div className="voice-tutor-content">

                {/* Input section */}
                <section className="voice-input-card">

                    <div className="voice-section-heading">
                        <span className="voice-section-icon">📚</span>

                        <div>
                            <h2>What would you like to learn?</h2>
                            <p>
                                Enter a topic and let your AI tutor explain it.
                            </p>
                        </div>
                    </div>

                    {/* Topic */}
                    <div className="voice-form-group">
                        <label htmlFor="voice-topic">
                            Topic <span>*</span>
                        </label>

                        <input
                            id="voice-topic"
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="Example: Object Oriented Programming in Java"
                            disabled={loading}
                        />
                    </div>

                    {/* Study material */}
                    <div className="voice-form-group">
                        <label htmlFor="voice-material">
                            Study material
                            <span className="voice-optional">(Optional)</span>
                        </label>

                        <textarea
                            id="voice-material"
                            value={studyMaterial}
                            onChange={(e) =>
                                setStudyMaterial(e.target.value)
                            }
                            placeholder="Paste your notes, textbook content, or study material here..."
                            rows={6}
                            disabled={loading}
                        />

                        <small>
                            Your tutor will use this material to make the
                            explanation more relevant.
                        </small>
                    </div>

                    {/* Explanation level */}
                    <div className="voice-form-group">
                        <label htmlFor="voice-level">
                            Explanation level
                        </label>

                        <select
                            id="voice-level"
                            value={level}
                            onChange={(e) => setLevel(e.target.value)}
                            disabled={loading}
                        >
                            <option value="Beginner">Beginner</option>
                            <option value="Simple">Simple</option>
                            <option value="Detailed">Detailed</option>
                            <option value="Exam Preparation">
                                Exam Preparation
                            </option>
                        </select>
                    </div>

                    {/* Error message */}
                    {error && (
                        <div className="voice-error">
                            <span>⚠️</span>
                            <p>{error}</p>
                        </div>
                    )}

                    {/* Generate button */}
                    <button
                        type="button"
                        className="voice-generate-button"
                        onClick={() => generateExplanation()}
                        disabled={loading || !topic.trim()}
                    >
                        {loading ? (
                            <>
                                <span className="voice-spinner"></span>
                                Preparing your explanation...
                            </>
                        ) : (
                            <>
                                ✨ Explain This Topic
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        className="voice-reset-button"
                        onClick={resetTutor}
                        disabled={loading && !answer}
                    >
                        ↻ Start New Topic
                    </button>

                </section>

                {/* Answer section */}
                <section className="voice-answer-card">

                    <div className="voice-section-heading">
                        <span className="voice-section-icon">🤖</span>

                        <div>
                            <h2>Your AI Explanation</h2>
                            <p>
                                Learn at your own pace with your personal tutor.
                            </p>
                        </div>
                    </div>

                    {/* Empty state */}
                    {!answer && !loading && (
                        <div className="voice-empty-state">
                            <div className="voice-empty-icon">
                                🎓
                            </div>

                            <h3>Ready to learn?</h3>

                            <p>
                                Enter a topic on the left and click
                                <strong> Explain This Topic </strong>
                                to receive your AI-generated explanation.
                            </p>
                        </div>
                    )}

                    {/* Loading state */}
                    {loading && (
                        <div className="voice-loading">
                            <div className="voice-loading-icon">✨</div>

                            <h3>Your AI tutor is thinking...</h3>

                            <p>
                                Preparing a clear explanation for you.
                                This may take a few seconds.
                            </p>
                        </div>
                    )}

                    {/* Explanation */}
                    {answer && !loading && (
                        <>
                            <div className="voice-answer-toolbar">
                                <span>✨ AI-generated learning explanation</span>

                                <button
                                    type="button"
                                    onClick={resetTutor}
                                    title="Start a new topic"
                                >
                                    New topic
                                </button>
                            </div>

                            <div className="voice-answer-text">
                                {answer}
                            </div>

                            {/* Speech controls */}
                            <div className="voice-audio-section">
                                <h3>🎧 Listen to your explanation</h3>

                                <p>
                                    Listen to the explanation instead of
                                    reading it.
                                </p>

                                <div className="voice-controls">

                                    <button
                                        type="button"
                                        onClick={playExplanation}
                                        disabled={speaking && !paused}
                                    >
                                        ▶ Play
                                    </button>

                                    <button
                                        type="button"
                                        onClick={pauseExplanation}
                                        disabled={!speaking || paused}
                                    >
                                        ⏸ Pause
                                    </button>

                                    <button
                                        type="button"
                                        onClick={playExplanation}
                                        disabled={!paused}
                                    >
                                        ▶ Resume
                                    </button>

                                    <button
                                        type="button"
                                        onClick={stopExplanation}
                                        disabled={!speaking && !paused}
                                    >
                                        ⏹ Stop
                                    </button>

                                </div>

                                {speaking && !paused && (
                                    <small className="voice-speaking-status">
                                        🔊 Your AI tutor is speaking...
                                    </small>
                                )}

                                {paused && (
                                    <small className="voice-speaking-status">
                                        ⏸ Explanation paused.
                                    </small>
                                )}
                            </div>

                            {/* Follow-up section */}
                            <div className="voice-followup">

                                <h3>💬 Ask your tutor a question</h3>

                                <p>
                                    Need more clarity? Ask another question
                                    about this topic.
                                </p>

                                <textarea
                                    value={followUp}
                                    onChange={(e) =>
                                        setFollowUp(e.target.value)
                                    }
                                    placeholder="Example: Can you explain this with another real-life example?"
                                    rows={3}
                                    disabled={loading}
                                />

                                <div className="voice-followup-actions">

                                    <button
                                        type="button"
                                        onClick={
                                            listening
                                                ? stopListening
                                                : startListening
                                        }
                                        className="voice-mic-button"
                                        disabled={loading}
                                    >
                                        {listening
                                            ? "⏹ Stop Recording"
                                            : "🎙️ Ask by Voice"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={submitFollowUp}
                                        className="voice-send-button"
                                        disabled={loading || !followUp.trim()}
                                    >
                                        {loading
                                            ? "Thinking..."
                                            : "Send Question →"}
                                    </button>

                                </div>

                            </div>
                        </>
                    )}

                </section>

            </div>

            {/* Footer */}
            <div className="voice-tutor-footer">
                <span>🎓 StudyMate AI</span>
                <p>Learn smarter. Prepare better. Achieve more.</p>
            </div>

        </div>
    );
}

export default VoiceTutor;
