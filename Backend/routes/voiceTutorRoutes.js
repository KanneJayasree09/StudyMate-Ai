
const express = require("express");
const router = express.Router();

// Import Voice Tutor controller
const {
    explainTopic
} = require("../controllers/voiceTutorController");

// ==========================================
// AI VOICE TUTOR ROUTE
// ==========================================

// POST /api/voice-tutor
router.post("/voice-tutor", explainTopic);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
