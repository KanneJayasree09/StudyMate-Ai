
const express = require("express");

const router = express.Router();

// Import planner controller functions
const {
    createTask,
    getTasks,
    updateTask,
    deleteTask,
    generateStudyPlan
} = require("../controllers/plannerController");

// ==========================================
// ROUTE TEST
// ==========================================

// Test whether planner routes are loaded
router.get("/planner/test", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Study Planner routes are working!"
    });
});

// ==========================================
// MANUAL STUDY PLANNER ROUTES
// ==========================================

// Create a study task
router.post("/planner", createTask);

// Get all study tasks
router.get("/planner", getTasks);

// Update a study task
router.patch("/planner/:id", updateTask);

// Delete a study task
router.delete("/planner/:id", deleteTask);

// ==========================================
// AI STUDY PLANNER ROUTES
// ==========================================

// Generate an AI-powered study schedule
router.post("/planner/generate", generateStudyPlan);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
