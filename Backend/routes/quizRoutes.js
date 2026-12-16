
const express = require("express");
const router = express.Router();

const {
    generateQuiz
} = require("../controllers/quizController");

// Generate 10 AI-powered quiz questions
router.post("/", generateQuiz);

module.exports = router;
