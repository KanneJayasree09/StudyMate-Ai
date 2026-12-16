
const { GoogleGenAI } = require("@google/genai");
const path = require("path");

require("dotenv").config({
    path: path.join(__dirname, "../.env")
});

if (!process.env.GEMINI_API_KEY) {
    console.error("ERROR: GEMINI_API_KEY is missing from Backend/.env");
}

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Temporary storage for existing manual API.
// The React planner will use Firestore for permanent task storage.
let studyTasks = [];

// ==========================================
// CREATE MANUAL TASK
// ==========================================

const createTask = (req, res) => {
    const {
        taskName,
        date,
        subject,
        startTime,
        duration,
        priority
    } = req.body;

    if (!taskName || !taskName.trim()) {
        return res.status(400).json({
            success: false,
            message: "Please enter a task name."
        });
    }

    const newTask = {
        id: Date.now(),
        taskName: taskName.trim(),
        subject: subject || "",
        date: date || new Date().toISOString().slice(0, 10),
        startTime: startTime || "",
        duration: Number(duration) || 60,
        priority: priority || "medium",
        completed: false
    };

    studyTasks.push(newTask);

    return res.status(201).json({
        success: true,
        message: "Study task created successfully!",
        task: newTask
    });
};

// ==========================================
// GET MANUAL TASKS
// ==========================================

const getTasks = (req, res) => {
    return res.status(200).json({
        success: true,
        tasks: studyTasks
    });
};

// ==========================================
// UPDATE MANUAL TASK
// ==========================================

const updateTask = (req, res) => {
    const { id } = req.params;
    const { completed } = req.body;

    const task = studyTasks.find(
        task => task.id === Number(id)
    );

    if (!task) {
        return res.status(404).json({
            success: false,
            message: "Task not found."
        });
    }

    if (typeof completed !== "boolean") {
        return res.status(400).json({
            success: false,
            message: "Completed must be true or false."
        });
    }

    task.completed = completed;

    return res.status(200).json({
        success: true,
        message: "Task updated successfully!",
        task
    });
};

// ==========================================
// DELETE MANUAL TASK
// ==========================================

const deleteTask = (req, res) => {
    const { id } = req.params;

    const taskExists = studyTasks.some(
        task => task.id === Number(id)
    );

    if (!taskExists) {
        return res.status(404).json({
            success: false,
            message: "Task not found."
        });
    }

    studyTasks = studyTasks.filter(
        task => task.id !== Number(id)
    );

    return res.status(200).json({
        success: true,
        message: "Study task deleted successfully!"
    });
};

// ==========================================
// GENERATE AI STUDY PLAN
// ==========================================

const generateStudyPlan = async (req, res) => {
    try {
        const {
            subjects,
            examDate,
            startDate,
            availableHours,
            studyDays,
            preferences
        } = req.body;

        // Validate subjects
        if (
            !Array.isArray(subjects) ||
            subjects.length === 0 ||
            !subjects.some(subject =>
                typeof subject === "string" && subject.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one subject."
            });
        }

        // Validate available hours
        const hours = Number(availableHours);

        if (!Number.isFinite(hours) || hours <= 0 || hours > 16) {
            return res.status(400).json({
                success: false,
                message: "Available study hours must be between 0 and 16."
            });
        }

        const validSubjects = subjects
            .filter(subject =>
                typeof subject === "string" && subject.trim()
            )
            .map(subject => subject.trim());

        const today = startDate ||
            new Date().toISOString().slice(0, 10);

        const prompt = `
You are StudyMate AI, an expert student study planner.

Create a realistic and well-organised study schedule.

STUDENT INFORMATION:

Subjects:
${validSubjects.join(", ")}

Schedule start date:
${today}

Exam date:
${examDate || "Not specified"}

Available study hours per day:
${hours}

Preferred study days:
${Array.isArray(studyDays) && studyDays.length
    ? studyDays.join(", ")
    : "Every day"}

Additional preferences:
${preferences || "No additional preferences"}

INSTRUCTIONS:

1. Create a practical study schedule.
2. Divide difficult subjects into smaller study sessions.
3. Include revision and practice sessions.
4. Include short breaks between longer study sessions.
5. Do not schedule more than the available daily study hours.
6. Distribute subjects reasonably across the schedule.
7. Give each task a meaningful title and description.
8. Set priority to high, medium or low.
9. Use dates in YYYY-MM-DD format.
10. Use 24-hour time format, HH:mm.
11. Keep each study task duration in minutes.
12. Avoid overlapping study sessions.
13. Do not create tasks on days the student has excluded.
14. Generate a manageable schedule, not an unrealistic timetable.

RETURN ONLY VALID JSON in this exact structure:

{
  "planTitle": "My AI Study Plan",
  "description": "A short description of the schedule",
  "tasks": [
    {
      "taskName": "Revise Java OOP",
      "subject": "Java",
      "date": "2026-12-15",
      "startTime": "09:00",
      "duration": 60,
      "priority": "high",
      "description": "Revise inheritance and polymorphism"
    }
  ]
}

Do not include Markdown or text outside the JSON.
`;

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });

        const responseText = response.text;

        if (!responseText) {
            throw new Error("Gemini returned an empty study plan.");
        }

        let plan;

        try {
            plan = JSON.parse(responseText);
        } catch (parseError) {
            console.error("AI JSON response:", responseText);
            throw new Error("AI returned an invalid study plan format.");
        }

        if (
            !plan ||
            !Array.isArray(plan.tasks) ||
            plan.tasks.length === 0
        ) {
            throw new Error("AI did not generate any study tasks.");
        }

        const validTasks = plan.tasks.map(task => {
            if (
                !task.taskName ||
                !task.subject ||
                !task.date ||
                !task.startTime ||
                !Number.isFinite(Number(task.duration)) ||
                Number(task.duration) <= 0 ||
                !["high", "medium", "low"].includes(
                    String(task.priority).toLowerCase()
                )
            ) {
                throw new Error("AI generated an invalid study task.");
            }

            return {
                taskName: String(task.taskName),
                subject: String(task.subject),
                date: String(task.date),
                startTime: String(task.startTime),
                duration: Number(task.duration),
                priority: String(task.priority).toLowerCase(),
                description: String(task.description || ""),
                completed: false,
                source: "AI"
            };
        });

        return res.status(200).json({
            success: true,
            message: "AI study schedule generated successfully!",
            plan: {
                planTitle: plan.planTitle || "My AI Study Plan",
                description: plan.description || "",
                tasks: validTasks
            }
        });

    } catch (error) {
        console.error("AI STUDY PLANNER ERROR:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate your study schedule.",
            error: error.message
        });
    }
};

module.exports = {
    createTask,
    getTasks,
    updateTask,
    deleteTask,
    generateStudyPlan
};
