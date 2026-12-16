
const express = require("express");
const cors = require("cors");

const app = express();

// ==========================================
// IMPORT ROUTES
// ==========================================

const healthRoutes = require("./routes/healthRoutes");
const chatRoutes = require("./routes/chatRoutes");
const summaryRoutes = require("./routes/summaryRoutes");
const quizRoutes = require("./routes/quizRoutes");
const plannerRoutes = require("./routes/plannerRoutes");
const voiceTutorRoutes = require("./routes/voiceTutorRoutes");

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors());
app.use(express.json());

// ==========================================
// API ROUTES
// ==========================================

app.use("/api", healthRoutes);
app.use("/api", chatRoutes);
app.use("/api", summaryRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api", plannerRoutes);

// AI Voice Tutor
app.use("/api", voiceTutorRoutes);

// ==========================================
// VOICE TUTOR TEST ROUTE
// ==========================================

app.get("/api/voice-tutor-test", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Voice Tutor API is connected successfully!"
    });
});

// ==========================================
// DEFAULT ROUTE
// ==========================================

app.get("/", (req, res) => {
    res.status(200).send("Welcome to StudyMate AI!");
});

// ==========================================
// API NOT FOUND HANDLER
// ==========================================

app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found."
    });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
    console.error("========== BACKEND ERROR ==========");
    console.error(err.message);
    console.error("===================================");

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error."
    });
});

// ==========================================
// EXPORT APP
// ==========================================

module.exports = app;
