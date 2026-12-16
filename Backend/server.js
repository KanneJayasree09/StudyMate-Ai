
const app = require("./app");

const PORT = 5000;

app.listen(PORT, () => {
    console.log("====================================");
    console.log("StudyMate AI backend started");
    console.log(`Server URL: http://localhost:${PORT}`);
    console.log("Voice Tutor API: POST /api/voice-tutor");
    console.log("====================================");
});
