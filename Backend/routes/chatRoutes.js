
const express = require("express");

const router = express.Router();

const {
    sendMessage
} = require("../controllers/chatController");

// POST chat API
router.post("/chat", sendMessage);

module.exports = router;
