
const checkHealth = (req, res) => {
    res.status(200).json({
        success: true,
        message: "StudyMate AI backend is working!",
        status: "Active"
    });
};

module.exports = {
    checkHealth
};
