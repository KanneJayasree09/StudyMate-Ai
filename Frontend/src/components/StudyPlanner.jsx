
import { useState, useEffect, useMemo } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";

import { db } from "../firebase";
import "./StudyPlanner.css";

const getLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDate = (dateString) => {
  if (!dateString) return "";

  return new Date(`${dateString}T00:00:00`).toLocaleDateString(
    "en-GB",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  );
};

const initialTaskForm = () => ({
  taskName: "",
  subject: "",
  date: getLocalDate(),
  startTime: "09:00",
  duration: 60,
  priority: "medium",
  description: ""
});

function StudyPlanner({ user, onBack }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState(initialTaskForm());

  const [selectedDate, setSelectedDate] = useState(getLocalDate());
  const [weekOffset, setWeekOffset] = useState(0);

  const [showAIForm, setShowAIForm] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState(null);

  const [aiForm, setAiForm] = useState({
    subjects: "",
    startDate: getLocalDate(),
    examDate: "",
    availableHours: 3,
    studyDays: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday"
    ],
    preferences: "Include breaks, revision sessions and practice questions."
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const tasksCollection = useMemo(() => {
    if (!user?.uid) return null;

    return collection(db, "users", user.uid, "studyTasks");
  }, [user?.uid]);

  // Load tasks from Firestore
  useEffect(() => {
    if (!tasksCollection) {
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      tasksCollection,
      (snapshot) => {
        const loadedTasks = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        loadedTasks.sort((a, b) => {
          const dateComparison = (a.date || "").localeCompare(b.date || "");

          if (dateComparison !== 0) return dateComparison;

          return (a.startTime || "").localeCompare(b.startTime || "");
        });

        setTasks(loadedTasks);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading study tasks:", err);
        setError("Unable to load study tasks. Please check Firestore permissions.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [tasksCollection]);

  // Statistics
  const completedTasks = tasks.filter((task) => task.completed).length;
  const pendingTasks = tasks.length - completedTasks;

  const progress = tasks.length
    ? Math.round((completedTasks / tasks.length) * 100)
    : 0;

  const selectedTasks = tasks.filter(
    (task) => task.date === selectedDate
  );

  // Generate current week's dates
  const weekDates = useMemo(() => {
    const today = new Date();
    const day = today.getDay();

    const monday = new Date(today);
    monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
    monday.setDate(monday.getDate() + weekOffset * 7);

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);

      return {
        value: getLocalDate(date),
        day: date.toLocaleDateString("en-US", { weekday: "short" }),
        number: date.getDate()
      };
    });
  }, [weekOffset]);

  // Task form changes
  const handleTaskChange = (event) => {
    const { name, value } = event.target;

    setTaskForm((previous) => ({
      ...previous,
      [name]: name === "duration" ? Number(value) : value
    }));
  };

  // Open add task form
  const openAddTask = () => {
    setEditingTask(null);

    setTaskForm({
      ...initialTaskForm(),
      date: selectedDate
    });

    setShowTaskForm(true);
    setError("");
    setMessage("");
  };

  // Open edit task form
  const openEditTask = (task) => {
    setEditingTask(task.id);

    setTaskForm({
      taskName: task.taskName || "",
      subject: task.subject || "",
      date: task.date || getLocalDate(),
      startTime: task.startTime || "09:00",
      duration: Number(task.duration) || 60,
      priority: task.priority || "medium",
      description: task.description || ""
    });

    setShowTaskForm(true);
    setError("");
    setMessage("");
  };

  // Create or update task
  const handleSaveTask = async (event) => {
    event.preventDefault();

    if (!user?.uid) {
      setError("Please log in to save study tasks.");
      return;
    }

    if (!taskForm.taskName.trim() || !taskForm.date) {
      setError("Please enter a task name and date.");
      return;
    }

    setError("");
    setMessage("");

    try {
      const taskData = {
        ...taskForm,
        taskName: taskForm.taskName.trim(),
        subject: taskForm.subject.trim(),
        duration: Number(taskForm.duration),
        updatedAt: serverTimestamp()
      };

      if (editingTask) {
        await updateDoc(
          doc(db, "users", user.uid, "studyTasks", editingTask),
          taskData
        );

        setMessage("Study task updated successfully!");
      } else {
        await addDoc(tasksCollection, {
          ...taskData,
          completed: false,
          source: "Manual",
          createdAt: serverTimestamp()
        });

        setMessage("Study task added successfully!");
      }

      setShowTaskForm(false);
      setEditingTask(null);
      setTaskForm(initialTaskForm());
    } catch (err) {
      console.error("Error saving task:", err);
      setError("Unable to save task. Please try again.");
    }
  };

  // Complete or uncomplete task
  const toggleTask = async (task) => {
    try {
      await updateDoc(
        doc(db, "users", user.uid, "studyTasks", task.id),
        {
          completed: !task.completed,
          updatedAt: serverTimestamp()
        }
      );
    } catch (err) {
      console.error("Error updating task:", err);
      setError("Unable to update task.");
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this study task?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(
        doc(db, "users", user.uid, "studyTasks", taskId)
      );

      setMessage("Study task deleted successfully!");
      setError("");
    } catch (err) {
      console.error("Error deleting task:", err);
      setError("Unable to delete task.");
    }
  };

  // AI form changes
  const handleAIChange = (event) => {
    const { name, value } = event.target;

    setAiForm((previous) => ({
      ...previous,
      [name]: name === "availableHours" ? Number(value) : value
    }));
  };

  const toggleStudyDay = (day) => {
    setAiForm((previous) => ({
      ...previous,
      studyDays: previous.studyDays.includes(day)
        ? previous.studyDays.filter((item) => item !== day)
        : [...previous.studyDays, day]
    }));
  };

  // Generate AI schedule
  const generateAIPlan = async (event) => {
    event.preventDefault();

    const subjects = aiForm.subjects
      .split(",")
      .map((subject) => subject.trim())
      .filter(Boolean);

    if (subjects.length === 0) {
      setError("Please enter at least one subject.");
      return;
    }

    if (!aiForm.startDate || !aiForm.examDate) {
      setError("Please select your start date and exam date.");
      return;
    }

    if (aiForm.examDate <= aiForm.startDate) {
      setError("Exam date must be after the start date.");
      return;
    }

    if (aiForm.studyDays.length === 0) {
      setError("Please select at least one study day.");
      return;
    }

    setGenerating(true);
    setError("");
    setMessage("");
    setGeneratedPlan(null);

    try {
      const response = await fetch(
        "http://localhost:5000/api/planner/generate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            subjects,
            startDate: aiForm.startDate,
            examDate: aiForm.examDate,
            availableHours: aiForm.availableHours,
            studyDays: aiForm.studyDays,
            preferences: aiForm.preferences
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success || !data.plan?.tasks?.length) {
        throw new Error(data.message || "AI could not generate a study plan.");
      }

      setGeneratedPlan(data.plan);
      setMessage("Your AI study schedule is ready to preview!");
    } catch (err) {
      console.error("AI plan generation error:", err);
      setError(
        err.message || "Unable to generate your AI study plan. Check your backend."
      );
    } finally {
      setGenerating(false);
    }
  };

  // Save generated AI schedule to Firestore
  const saveGeneratedPlan = async () => {
    if (!generatedPlan?.tasks?.length || !user?.uid) return;

    setSavingPlan(true);
    setError("");
    setMessage("");

    try {
      if (generatedPlan.tasks.length > 500) {
        throw new Error("The generated schedule contains too many tasks.");
      }

      const batch = writeBatch(db);

      generatedPlan.tasks.forEach((task) => {
        const newTaskRef = doc(
          collection(db, "users", user.uid, "studyTasks")
        );

        batch.set(newTaskRef, {
          taskName: task.taskName || "Study Session",
          subject: task.subject || "",
          date: task.date || aiForm.startDate,
          startTime: task.startTime || "09:00",
          duration: Number(task.duration) || 60,
          priority: task.priority || "medium",
          description: task.description || "",
          completed: false,
          source: "AI",
          planTitle: generatedPlan.planTitle || "AI Study Plan",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();

      setMessage("AI study schedule saved successfully!");
      setGeneratedPlan(null);
      setShowAIForm(false);
    } catch (err) {
      console.error("Error saving AI plan:", err);
      setError(err.message || "Unable to save the generated schedule.");
    } finally {
      setSavingPlan(false);
    }
  };

  return (
    <div className="study-planner-page">

      <div className="planner-header">
        <div>
          <button className="planner-back-button" onClick={onBack}>
            ← Back to Dashboard
          </button>

          <h1>Study Planner</h1>
          <p>Organize your learning and prepare smarter with AI.</p>
        </div>

        <div className="planner-header-actions">
          <button
            className="planner-ai-button"
            onClick={() => {
              setShowAIForm(!showAIForm);
              setGeneratedPlan(null);
              setError("");
              setMessage("");
            }}
          >
            ✨ Generate AI Plan
          </button>

          <button className="planner-add-button" onClick={openAddTask}>
            + Add Task
          </button>
        </div>
      </div>

      {message && (
        <div className="planner-message">{message}</div>
      )}

      {error && (
        <div className="planner-error">{error}</div>
      )}

      {/* Statistics */}
      <div className="planner-stats">

        <div className="planner-stat-card">
          <span className="planner-stat-icon">📚</span>
          <div>
            <h3>{tasks.length}</h3>
            <p>Total Tasks</p>
          </div>
        </div>

        <div className="planner-stat-card">
          <span className="planner-stat-icon">✅</span>
          <div>
            <h3>{completedTasks}</h3>
            <p>Completed</p>
          </div>
        </div>

        <div className="planner-stat-card">
          <span className="planner-stat-icon">⏳</span>
          <div>
            <h3>{pendingTasks}</h3>
            <p>Pending</p>
          </div>
        </div>

        <div className="planner-stat-card">
          <span className="planner-stat-icon">📈</span>
          <div>
            <h3>{progress}%</h3>
            <p>Progress</p>
          </div>
        </div>

      </div>

      {/* Progress */}
      <div className="planner-progress-card">
        <div className="planner-progress-heading">
          <h3>Overall Study Progress</h3>
          <strong>{progress}%</strong>
        </div>

        <div className="planner-progress-track">
          <div
            className="planner-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* AI Form */}
      {showAIForm && (
        <div className="planner-form-card">
          <h2>✨ Generate Your AI Study Schedule</h2>

          <p>
            Enter your subjects and exam details. Gemini will create a
            personalized study schedule.
          </p>

          <form onSubmit={generateAIPlan}>

            <div className="planner-form-group">
              <label>Subjects (separate with commas)</label>
              <input
                name="subjects"
                value={aiForm.subjects}
                onChange={handleAIChange}
                placeholder="Java, React, Database Management"
                required
              />
            </div>

            <div className="planner-form-grid">

              <div className="planner-form-group">
                <label>Start Date</label>
                <input
                  type="date"
                  name="startDate"
                  value={aiForm.startDate}
                  onChange={handleAIChange}
                  required
                />
              </div>

              <div className="planner-form-group">
                <label>Exam Date</label>
                <input
                  type="date"
                  name="examDate"
                  value={aiForm.examDate}
                  min={aiForm.startDate}
                  onChange={handleAIChange}
                  required
                />
              </div>

              <div className="planner-form-group">
                <label>Available Hours Per Day</label>
                <input
                  type="number"
                  name="availableHours"
                  min="1"
                  max="12"
                  value={aiForm.availableHours}
                  onChange={handleAIChange}
                  required
                />
              </div>

            </div>

            <div className="planner-form-group">
              <label>Available Study Days</label>

              <div className="planner-days">
                {[
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                  "Sunday"
                ].map((day) => (
                  <label key={day} className="planner-day-option">
                    <input
                      type="checkbox"
                      checked={aiForm.studyDays.includes(day)}
                      onChange={() => toggleStudyDay(day)}
                    />
                    {day.slice(0, 3)}
                  </label>
                ))}
              </div>
            </div>

            <div className="planner-form-group">
              <label>Study Preferences</label>
              <textarea
                name="preferences"
                value={aiForm.preferences}
                onChange={handleAIChange}
                rows="3"
                placeholder="Describe how you want to study..."
              />
            </div>

            <button
              type="submit"
              className="planner-ai-button"
              disabled={generating}
            >
              {generating ? "Generating Schedule..." : "✨ Generate Schedule"}
            </button>

          </form>
        </div>
      )}

      {/* AI Generated Preview */}
      {generatedPlan && (
        <div className="planner-preview-card">

          <div className="planner-preview-heading">
            <div>
              <span className="planner-ai-label">AI GENERATED PLAN</span>
              <h2>{generatedPlan.planTitle || "Your Study Schedule"}</h2>
              <p>{generatedPlan.description}</p>
            </div>
          </div>

          <h3>
            Preview ({generatedPlan.tasks.length} study sessions)
          </h3>

          <div className="planner-preview-list">
            {generatedPlan.tasks.map((task, index) => (
              <div className="planner-preview-item" key={index}>
                <div>
                  <strong>{task.taskName}</strong>
                  <p>
                    {task.subject || "General"} · {formatDate(task.date)}
                    {" · "}
                    {task.startTime || "09:00"}
                  </p>
                </div>

                <span>{task.duration || 60} min</span>
              </div>
            ))}
          </div>

          <div className="planner-preview-actions">
            <button
              className="planner-add-button"
              onClick={saveGeneratedPlan}
              disabled={savingPlan}
            >
              {savingPlan ? "Saving..." : "Save Schedule to My Planner"}
            </button>

            <button
              className="planner-cancel-button"
              onClick={() => setGeneratedPlan(null)}
            >
              Discard
            </button>
          </div>

        </div>
      )}

      {/* Weekly Calendar */}
      <div className="planner-calendar-card">

        <div className="planner-section-heading">
          <div>
            <h2>Weekly Calendar</h2>
            <p>Select a date to view your study tasks.</p>
          </div>

          <div className="planner-week-navigation">
            <button onClick={() => setWeekOffset((value) => value - 1)}>
              ‹
            </button>

            <button onClick={() => {
              setWeekOffset(0);
              setSelectedDate(getLocalDate());
            }}>
              Today
            </button>

            <button onClick={() => setWeekOffset((value) => value + 1)}>
              ›
            </button>
          </div>
        </div>

        <div className="planner-week-grid">
          {weekDates.map((date) => (
            <button
              key={date.value}
              className={`planner-week-day ${
                selectedDate === date.value ? "active" : ""
              }`}
              onClick={() => setSelectedDate(date.value)}
            >
              <span>{date.day}</span>
              <strong>{date.number}</strong>

              {tasks.some((task) => task.date === date.value) && (
                <span className="planner-day-dot" />
              )}
            </button>
          ))}
        </div>

      </div>

      {/* Selected Date Tasks */}
      <div className="planner-tasks-card">

        <div className="planner-section-heading">
          <div>
            <h2>Study Tasks</h2>
            <p>{formatDate(selectedDate)}</p>
          </div>

          <button className="planner-add-button" onClick={openAddTask}>
            + Add Task
          </button>
        </div>

        {loading ? (
          <div className="planner-empty">
            Loading your study tasks...
          </div>
        ) : selectedTasks.length === 0 ? (
          <div className="planner-empty">
            <span>📖</span>
            <h3>No study tasks for this date</h3>
            <p>Add a task or generate an AI study schedule.</p>

            <button className="planner-add-button" onClick={openAddTask}>
              Create Your First Task
            </button>
          </div>
        ) : (
          <div className="planner-task-list">

            {selectedTasks.map((task) => (
              <div
                className={`planner-task-item ${
                  task.completed ? "completed" : ""
                }`}
                key={task.id}
              >

                <button
                  className={`planner-complete-button ${
                    task.completed ? "checked" : ""
                  }`}
                  onClick={() => toggleTask(task)}
                  title="Mark task as completed"
                >
                  {task.completed ? "✓" : ""}
                </button>

                <div className="planner-task-details">
                  <h3>{task.taskName}</h3>

                  <p>
                    {task.subject || "General"}
                    {" · "}
                    {task.startTime || "09:00"}
                    {" · "}
                    {task.duration || 60} minutes
                  </p>

                  {task.description && (
                    <p className="planner-task-description">
                      {task.description}
                    </p>
                  )}

                  <div className="planner-task-tags">
                    <span className={`priority-${task.priority || "medium"}`}>
                      {(task.priority || "medium").toUpperCase()} PRIORITY
                    </span>

                    <span className="planner-source-tag">
                      {task.source === "AI" ? "✨ AI Generated" : "✍️ Manual"}
                    </span>
                  </div>
                </div>

                <div className="planner-task-actions">
                  <button
                    onClick={() => openEditTask(task)}
                    title="Edit task"
                  >
                    ✏️
                  </button>

                  <button
                    onClick={() => handleDeleteTask(task.id)}
                    title="Delete task"
                  >
                    🗑️
                  </button>
                </div>

              </div>
            ))}

          </div>
        )}

      </div>

      {/* Add / Edit Task Modal */}
      {showTaskForm && (
        <div className="planner-modal-overlay">
          <div className="planner-modal">

            <div className="planner-modal-heading">
              <h2>{editingTask ? "Edit Study Task" : "Add Study Task"}</h2>

              <button onClick={() => setShowTaskForm(false)}>
                ×
              </button>
            </div>

            <form onSubmit={handleSaveTask}>

              <div className="planner-form-group">
                <label>Task Name</label>
                <input
                  name="taskName"
                  value={taskForm.taskName}
                  onChange={handleTaskChange}
                  placeholder="Example: Java Revision"
                  required
                />
              </div>

              <div className="planner-form-group">
                <label>Subject</label>
                <input
                  name="subject"
                  value={taskForm.subject}
                  onChange={handleTaskChange}
                  placeholder="Example: Java"
                />
              </div>

              <div className="planner-form-grid">

                <div className="planner-form-group">
                  <label>Date</label>
                  <input
                    type="date"
                    name="date"
                    value={taskForm.date}
                    onChange={handleTaskChange}
                    required
                  />
                </div>

                <div className="planner-form-group">
                  <label>Start Time</label>
                  <input
                    type="time"
                    name="startTime"
                    value={taskForm.startTime}
                    onChange={handleTaskChange}
                    required
                  />
                </div>

                <div className="planner-form-group">
                  <label>Duration (minutes)</label>
                  <input
                    type="number"
                    name="duration"
                    min="5"
                    max="720"
                    value={taskForm.duration}
                    onChange={handleTaskChange}
                    required
                  />
                </div>

                <div className="planner-form-group">
                  <label>Priority</label>
                  <select
                    name="priority"
                    value={taskForm.priority}
                    onChange={handleTaskChange}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

              </div>

              <div className="planner-form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  value={taskForm.description}
                  onChange={handleTaskChange}
                  rows="3"
                  placeholder="Add task details..."
                />
              </div>

              <div className="planner-modal-actions">
                <button type="submit" className="planner-add-button">
                  {editingTask ? "Update Task" : "Save Task"}
                </button>

                <button
                  type="button"
                  className="planner-cancel-button"
                  onClick={() => setShowTaskForm(false)}
                >
                  Cancel
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default StudyPlanner;
