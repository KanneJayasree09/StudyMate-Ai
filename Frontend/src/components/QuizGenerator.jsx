
import { useState } from "react";
import { generateQuiz } from "../services/api";
import { auth, db } from "../firebase";
import {
  addDoc,
  collection,
  serverTimestamp
} from "firebase/firestore";

import LearningProgress from "./LearningProgress";
import "./QuizGenerator.css";

const TOTAL_QUESTIONS = 10;

function QuizGenerator({ onBack, user }) {
  const [topic, setTopic] = useState("JavaScript");
  const [difficulty, setDifficulty] = useState("easy");
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [quizNumber, setQuizNumber] = useState(1);
  const [saved, setSaved] = useState(false);

  const currentUser = user || auth.currentUser;

  const answeredCount = Object.keys(answers).length;

  const score = questions.filter(
    (question, index) =>
      answers[index] === question.correctAnswer
  ).length;

  const percentage = questions.length
    ? Math.round((score / questions.length) * 100)
    : 0;

  // Generate a new quiz
  const handleGenerate = async (isNext = false) => {
    if (!topic.trim()) {
      setError("Please enter a study topic.");
      return;
    }

    setLoading(true);
    setError("");
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setSaved(false);

    try {
      const data = await generateQuiz(
        topic.trim(),
        difficulty,
        TOTAL_QUESTIONS
      );

      if (
        !data ||
        !data.success ||
        !Array.isArray(data.questions) ||
        data.questions.length !== TOTAL_QUESTIONS
      ) {
        throw new Error(
          data?.message ||
          "AI must generate exactly 10 questions. Please try again."
        );
      }

      const validQuestions = data.questions.every(
        (question) =>
          question &&
          typeof question.question === "string" &&
          question.question.trim() &&
          Array.isArray(question.options) &&
          question.options.length === 4 &&
          question.options.every(
            (option) =>
              typeof option === "string" && option.trim()
          ) &&
          typeof question.correctAnswer === "string" &&
          question.options.includes(question.correctAnswer)
      );

      if (!validQuestions) {
        throw new Error(
          "Some generated questions are invalid. Please generate another quiz."
        );
      }

      setQuestions(data.questions);

      if (isNext) {
        setQuizNumber((previous) => previous + 1);
      }
    } catch (err) {
      console.error("Quiz generation error:", err);

      setError(
        err.message ||
        "Unable to generate quiz. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Select an answer
  const handleAnswerChange = (index, option) => {
    if (submitted || saving) return;

    setAnswers((previous) => ({
      ...previous,
      [index]: option
    }));

    setError("");
  };

  // Submit quiz and save result to Firestore
  const handleSubmit = async () => {
    if (saving || submitted) return;

    if (answeredCount !== TOTAL_QUESTIONS) {
      setError(
        "Please answer all 10 questions before submitting."
      );
      return;
    }

    const authenticatedUser = auth.currentUser || user;

    if (!authenticatedUser?.uid) {
      setError(
        "Your login session was not found. Please log in again."
      );
      return;
    }

    setError("");
    setSaving(true);

    try {
      const finalScore = questions.filter(
        (question, index) =>
          answers[index] === question.correctAnswer
      ).length;

      const scorePercentage = Math.round(
        (finalScore / TOTAL_QUESTIONS) * 100
      );

      const result = {
        topic: topic.trim(),
        difficulty,
        quizNumber,
        totalQuestions: TOTAL_QUESTIONS,
        attemptedQuestions: TOTAL_QUESTIONS,
        correctAnswers: finalScore,
        wrongAnswers: TOTAL_QUESTIONS - finalScore,
        scorePercentage,
        status: "Completed",
        completedAt: serverTimestamp()
      };

      const quizResultsRef = collection(
        db,
        "users",
        authenticatedUser.uid,
        "quizResults"
      );

      await addDoc(quizResultsRef, result);

      // Show result only after Firestore confirms the save
      setSubmitted(true);
      setSaved(true);

      console.log("Quiz result saved successfully.");
    } catch (err) {
      console.error("Quiz saving error:", err);

      setError(
        err.code
          ? `${err.code}: ${err.message}`
          : err.message ||
            "Your quiz could not be saved. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // Retry the same quiz
  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
    setSaved(false);
    setError("");
  };

  // Generate another quiz
  const handleNewQuiz = () => {
    handleGenerate(true);
  };

  return (
    <div className="quiz-page">

      {/* TOP NAVIGATION */}
      <div className="quiz-topbar">
        <button
          className="quiz-back"
          onClick={onBack}
          type="button"
        >
          ← Dashboard
        </button>

        <span className="quiz-topbar-label">
          STUDYMATE AI / QUIZ CENTER
        </span>
      </div>

      {/* HERO SECTION */}
      <section className="quiz-hero">
        <div className="quiz-hero-content">
          <span className="quiz-eyebrow">
            ✦ YOUR PERSONAL AI LEARNING ASSISTANT
          </span>

          <h1>
            Test your knowledge.
            <br />
            <span>Grow your confidence.</span>
          </h1>

          <p>
            Create an AI-powered quiz, challenge yourself,
            and track your learning progress.
          </p>
        </div>

        <div className="quiz-hero-icon">
          🧠
        </div>
      </section>

      {/* QUIZ ACHIEVEMENTS AND PERFORMANCE */}
      <LearningProgress user={currentUser} variant="quiz" />

      {/* QUIZ SETUP */}
      <section className="quiz-setup-card">
        <div className="quiz-section-heading">
          <div>
            <span className="quiz-step">STEP 01</span>
            <h2>Build your quiz</h2>
            <p>Choose what you want to learn today.</p>
          </div>

          <span className="quiz-setup-icon">✨</span>
        </div>

        <div className="quiz-form-grid">

          <div className="quiz-field">
            <label htmlFor="quiz-topic">
              Study topic
            </label>

            <input
              id="quiz-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Java, React, Database..."
              disabled={loading || saving}
            />
          </div>

          <div className="quiz-field">
            <label htmlFor="quiz-difficulty">
              Difficulty level
            </label>

            <select
              id="quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              disabled={loading || saving}
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

        </div>

        <div className="quiz-settings-bottom">
          <div className="quiz-question-info">
            <span>📝</span>

            <div>
              <strong>10 Questions</strong>
              <small>Multiple-choice assessment</small>
            </div>
          </div>

          <button
            className="quiz-generate-button"
            onClick={() => handleGenerate(false)}
            disabled={loading || saving || !topic.trim()}
            type="button"
          >
            {loading ? "Generating..." : "✦ Generate Quiz"}
          </button>
        </div>
      </section>

      {/* LOADING STATE */}
      {loading && (
        <div className="quiz-loading-card">
          <div className="quiz-loader">✦</div>

          <h3>
            StudyMate AI is preparing your quiz
          </h3>

          <p>
            Creating 10 questions for {topic}...
          </p>
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div className="quiz-error-message">
          ⚠️ {error}
        </div>
      )}

      {/* QUESTIONS */}
      {questions.length > 0 && (
        <section className="quiz-question-section">

          <div className="quiz-section-heading">
            <div>
              <span className="quiz-step">STEP 02</span>

              <h2>Your assessment</h2>

              <p>
                {topic} · {difficulty.toUpperCase()} · Quiz {quizNumber}
              </p>
            </div>

            <div className="quiz-question-count">
              {answeredCount}/{TOTAL_QUESTIONS}
            </div>
          </div>

          {/* PROGRESS BAR */}
          <div className="quiz-progress-track">
            <div
              className="quiz-progress-fill"
              style={{
                width: `${
                  (answeredCount / TOTAL_QUESTIONS) * 100
                }%`
              }}
            />
          </div>

          <div className="quiz-progress-label">
            <span>Questions answered</span>
            <strong>
              {answeredCount} of {TOTAL_QUESTIONS}
            </strong>
          </div>

          {/* QUESTION CARDS */}
          {questions.map((question, index) => (
            <article
              className="quiz-question-card"
              key={index}
            >

              <div className="quiz-question-title">
                <span className="question-number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div>
                  <span className="question-label">
                    QUESTION {index + 1}
                  </span>

                  <h3>{question.question}</h3>
                </div>
              </div>

              <div className="quiz-options-grid">
                {question.options.map(
                  (option, optionIndex) => {
                    const isSelected =
                      answers[index] === option;

                    const isCorrect =
                      submitted &&
                      option === question.correctAnswer;

                    const isWrong =
                      submitted &&
                      isSelected &&
                      !isCorrect;

                    return (
                      <label
                        key={optionIndex}
                        className={[
                          "quiz-answer-option",
                          isSelected ? "selected" : "",
                          isCorrect ? "correct" : "",
                          isWrong ? "wrong" : ""
                        ].join(" ")}
                      >
                        <input
                          type="radio"
                          name={`question-${index}`}
                          value={option}
                          checked={isSelected}
                          disabled={submitted || saving}
                          onChange={() =>
                            handleAnswerChange(index, option)
                          }
                        />

                        <span className="option-letter">
                          {String.fromCharCode(65 + optionIndex)}
                        </span>

                        <span className="option-text">
                          {option}
                        </span>

                        {isCorrect && <span>✓</span>}
                        {isWrong && <span>✕</span>}
                      </label>
                    );
                  }
                )}
              </div>

              {/* ANSWER FEEDBACK */}
              {submitted && (
                <div
                  className={
                    answers[index] === question.correctAnswer
                      ? "quiz-feedback correct-feedback"
                      : "quiz-feedback wrong-feedback"
                  }
                >
                  <strong>
                    {answers[index] === question.correctAnswer
                      ? "✓ Correct answer"
                      : "✕ Incorrect answer"}
                  </strong>

                  <p>
                    Correct answer: {question.correctAnswer}
                  </p>

                  {question.explanation && (
                    <p>{question.explanation}</p>
                  )}
                </div>
              )}

            </article>
          ))}

          {/* SUBMIT BUTTON */}
          {!submitted && (
            <div className="quiz-submit-area">
              <p>
                {answeredCount === TOTAL_QUESTIONS
                  ? "You're ready! Submit your answers."
                  : `Please answer ${
                      TOTAL_QUESTIONS - answeredCount
                    } more question(s).`}
              </p>

              <button
                className="quiz-submit-button"
                onClick={handleSubmit}
                disabled={
                  saving ||
                  answeredCount !== TOTAL_QUESTIONS
                }
                type="button"
              >
                {saving
                  ? "Saving Results..."
                  : "Submit My Quiz →"}
              </button>
            </div>
          )}

          {/* QUIZ RESULT */}
          {submitted && (
            <section className="quiz-result-card">

              <div className="result-icon">
                {percentage >= 80
                  ? "🏆"
                  : percentage >= 50
                  ? "🌟"
                  : "💪"}
              </div>

              <span className="quiz-step">
                QUIZ COMPLETED
              </span>

              <h2>
                {percentage >= 80
                  ? "Excellent work!"
                  : percentage >= 50
                  ? "Good effort!"
                  : "Keep practising!"}
              </h2>

              <p>Your performance summary</p>

              <div className="quiz-result-score">
                <strong>{percentage}%</strong>

                <span>
                  {score} out of {TOTAL_QUESTIONS} correct answers
                </span>
              </div>

              <div className="quiz-result-stats">
                <div>
                  <strong>{score}</strong>
                  <span>Correct</span>
                </div>

                <div>
                  <strong>
                    {TOTAL_QUESTIONS - score}
                  </strong>
                  <span>Incorrect</span>
                </div>

                <div>
                  <strong>{TOTAL_QUESTIONS}</strong>
                  <span>Attempted</span>
                </div>
              </div>

              {saved && (
                <p className="quiz-saved-message">
                  ✓ Your completed quiz has been saved
                  to My Learning Overview.
                </p>
              )}

              <div className="quiz-result-actions">
                <button
                  className="quiz-retry-button"
                  onClick={handleRetry}
                  type="button"
                >
                  ↻ Retry Quiz
                </button>

                <button
                  className="quiz-new-button"
                  onClick={handleNewQuiz}
                  disabled={loading || saving}
                  type="button"
                >
                  {loading
                    ? "Generating..."
                    : "Generate Another Quiz →"}
                </button>
              </div>

            </section>
          )}

        </section>
      )}

      {/* EMPTY STATE */}
      {!questions.length && !loading && (
        <div className="quiz-empty-state">
          <div>📚</div>

          <h3>
            Your next learning challenge starts here
          </h3>

          <p>
            Select your topic and difficulty, then generate
            your first AI-powered quiz.
          </p>
        </div>
      )}

    </div>
  );
}

export default QuizGenerator;
