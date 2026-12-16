
const summarizeNotes = (req, res) => {

    const { notes } = req.body;

    // Validate notes
    if (!notes || !notes.trim()) {
        return res.status(400).json({
            success: false,
            message: "Please enter your study notes."
        });
    }

    // Temporary summary response
    const summary = notes
        .split(".")
        .slice(0, 2)
        .join(".")
        .trim();

    res.status(200).json({
        success: true,
        originalNotes: notes,
        summary: summary
    });
};

module.exports = {
    summarizeNotes
};
