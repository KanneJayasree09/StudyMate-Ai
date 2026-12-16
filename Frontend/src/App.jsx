
import NotesSummary from "./components/NotesSummary";
import SavedNotes from "./components/SavedNotes";
import Bin from "./components/Bin";
import CalendarExams from "./components/CalendarExams";
import QuizGenerator from "./components/QuizGenerator";
import Profile from "./components/Profile";
import Settings from "./components/Settings";
import NotificationBell from "./components/NotificationBell";
import StudyPlanner from "./components/StudyPlanner";
import VoiceTutor from "./components/VoiceTutor";
import Login from "./auth/Login";

import { useState, useEffect, useRef } from "react";

import {
  collection,
  doc,
  onSnapshot,
  updateDoc
} from "firebase/firestore";

import { auth, db } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getUserProfile } from "./services/profileService";

import "./App.css";

const INITIAL_CHAT_MESSAGE = {
  role: "assistant",
  text: "Hi! 👋 Welcome to StudyMate AI. I'm your personal learning assistant. What would you like to study today?"
};

// Get today's date in local YYYY-MM-DD format
const getLocalDate = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// Convert 24-hour time into a readable time
const formatTaskTime = (time) => {
  if (!time) return "Time not set";

  const [hours, minutes] = time.split(":");

  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
};

// Convert duration into readable text
const formatTaskDuration = (duration) => {
  const minutes = Number(duration) || 0;

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
      return `${hours} ${hours === 1 ? "hour" : "hours"}`;
    }

    return `${hours} hr ${remainingMinutes} min`;
  }

  return `${minutes} minutes`;
};

function App() {
  const [activePage, setActivePage] = useState("dashboard");

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [chatMaximized, setChatMaximized] = useState(false);

  // REAL STUDY TASKS FROM FIRESTORE
  const [allStudyTasks, setAllStudyTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);

  // AI CHAT STATE
  const [chatMessages, setChatMessages] = useState([
    INITIAL_CHAT_MESSAGE
  ]);

  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const chatRequestRef = useRef(null);
  const chatBodyRef = useRef(null);

  // FIREBASE AUTHENTICATION
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // SAVED PROFILE DATA
  const [profilePhoto, setProfilePhoto] = useState("");
  const [profileName, setProfileName] = useState("");

  // DASHBOARD EXAMS FROM FIRESTORE
  const [dashboardExams, setDashboardExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(true);

  // PERSONAL THEME SETTINGS
  const [themeSettings, setThemeSettings] = useState({
    mode: "light",
    backgroundImage: "",
    backgroundName: "",
    customImage: ""
  });

  // CHECK LOGIN STATUS
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // LOAD PERSONAL THEME SETTINGS FROM FIRESTORE
  useEffect(() => {
    if (!user?.uid) {
      setThemeSettings({
        mode: "light",
        backgroundImage: "",
        backgroundName: "",
        customImage: ""
      });
      return;
    }

    const themeRef = doc(
      db,
      "users",
      user.uid,
      "settings",
      "theme"
    );

    const unsubscribe = onSnapshot(
      themeRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const savedTheme = snapshot.data();

          setThemeSettings({
            mode: savedTheme.mode || "light",
            backgroundImage: savedTheme.backgroundImage || "",
            backgroundName: savedTheme.backgroundName || "",
            customImage: savedTheme.customImage || ""
          });
        } else {
          setThemeSettings({
            mode: "light",
            backgroundImage: "",
            backgroundName: "",
            customImage: ""
          });
        }
      },
      (error) => {
        console.error("Theme loading error:", error);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // APPLY THEME GLOBALLY
  useEffect(() => {
    const mode = themeSettings.mode || "light";

    const image =
      themeSettings.customImage ||
      themeSettings.backgroundImage ||
      "";

    document.documentElement.setAttribute("data-theme", mode);

    document.body.style.backgroundColor =
      mode === "dark" ? "#151827" : "#f5f7ff";

    if (image) {
      const overlay =
        mode === "dark"
          ? "rgba(15, 20, 35, 0.65)"
          : "rgba(15, 20, 35, 0.25)";

      document.body.style.backgroundImage =
        `linear-gradient(${overlay}, ${overlay}), url("${image}")`;
    } else {
      document.body.style.backgroundImage = "none";
    }

    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundAttachment = "fixed";
  }, [themeSettings]);

  // LOAD PROFILE PHOTO AND NAME FROM FIRESTORE
  useEffect(() => {
    let isMounted = true;

    const loadDashboardProfile = async () => {
      if (!user?.uid) {
        setProfilePhoto("");
        setProfileName("");
        return;
      }

      try {
        const savedProfile = await getUserProfile(user.uid);

        if (!isMounted) return;

        setProfileName(
          savedProfile?.fullName ||
          user.displayName ||
          "Student"
        );

        const savedPhoto =
          savedProfile?.photoData ||
          (savedProfile?.avatar
            ? `/avatars/${savedProfile.avatar}`
            : "") ||
          savedProfile?.photoURL ||
          user.photoURL ||
          "";

        setProfilePhoto(savedPhoto);

      } catch (error) {
        console.error("Dashboard profile loading error:", error);

        if (isMounted) {
          setProfileName(user.displayName || "Student");
          setProfilePhoto(user.photoURL || "");
        }
      }
    };

    loadDashboardProfile();

    return () => {
      isMounted = false;
    };
  }, [user, activePage]);

  // REAL-TIME STUDY TASKS FROM FIRESTORE
  useEffect(() => {
    if (!user?.uid) {
      setAllStudyTasks([]);
      setTasksLoading(false);
      return;
    }

    setTasksLoading(true);

    const tasksRef = collection(
      db,
      "users",
      user.uid,
      "studyTasks"
    );

    const unsubscribe = onSnapshot(
      tasksRef,
      (snapshot) => {
        const taskList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        taskList.sort((a, b) => {
          const dateComparison = (a.date || "").localeCompare(
            b.date || ""
          );

          if (dateComparison !== 0) {
            return dateComparison;
          }

          return (a.startTime || "").localeCompare(
            b.startTime || ""
          );
        });

        setAllStudyTasks(taskList);
        setTasksLoading(false);
      },
      (error) => {
        console.error("Study tasks loading error:", error);
        setTasksLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // GET ALL OF TODAY'S STUDY TASKS
  const todayString = getLocalDate();

  const todayStudyTasks = allStudyTasks.filter(
    (task) => task.date === todayString
  );

  // GET ONLY INCOMPLETE TASKS FOR THE DASHBOARD
  const incompleteTodayStudyTasks = todayStudyTasks.filter(
    (task) => task.completed !== true
  );

  // TASKS FOR DASHBOARD AND NOTIFICATION BELL
  const studyTasks = incompleteTodayStudyTasks.map((task) => ({
    ...task,
    title: task.taskName || task.title || "Study Task",
    time: formatTaskTime(task.startTime),
    duration: formatTaskDuration(task.duration)
  }));

  // COMPLETED TASK IDS FOR TODAY
  const completedTasks = todayStudyTasks
    .filter((task) => task.completed === true)
    .map((task) => task.id);

  // DASHBOARD COUNTS FOR TODAY
  const completedTaskCount = completedTasks.length;

  const remainingTaskCount = incompleteTodayStudyTasks.length;

  // COMPLETE OR UNCOMPLETE TASK IN FIRESTORE
  const toggleTask = async (task) => {
    if (!user?.uid) {
      alert("Please log in to update your study tasks.");
      return;
    }

    try {
      await updateDoc(
        doc(
          db,
          "users",
          user.uid,
          "studyTasks",
          task.id
        ),
        {
          completed: !task.completed
        }
      );
    } catch (error) {
      console.error("Task update error:", error);

      alert("Unable to update your task. Please try again.");
    }
  };

  // REAL-TIME DASHBOARD EXAM UPDATES
  useEffect(() => {
    if (!user?.uid) {
      setDashboardExams([]);
      setExamsLoading(false);
      return;
    }

    setExamsLoading(true);

    const examsRef = collection(
      db,
      "users",
      user.uid,
      "exams"
    );

    const unsubscribe = onSnapshot(
      examsRef,
      (snapshot) => {
        const examList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }));

        examList.sort((a, b) => {
          return `${a.date} ${a.time}`.localeCompare(
            `${b.date} ${b.time}`
          );
        });

        setDashboardExams(examList);
        setExamsLoading(false);
      },
      (error) => {
        console.error("Dashboard exam loading error:", error);
        setExamsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // ONLY SHOW TODAY'S AND FUTURE EXAMS
  const today = new Date();

  const todayExamString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");

  const exams = dashboardExams.filter(
    (exam) => exam.date >= todayExamString
  );

  // SCROLL CHAT TO LATEST MESSAGE
  useEffect(() => {
    if (
      chatOpen &&
      !chatMinimized &&
      chatBodyRef.current
    ) {
      chatBodyRef.current.scrollTop =
        chatBodyRef.current.scrollHeight;
    }
  }, [
    chatMessages,
    chatLoading,
    chatOpen,
    chatMinimized
  ]);

  // SEND A MESSAGE TO THE GEMINI-POWERED BACKEND
  const handleSendMessage = async (event) => {
    event.preventDefault();

    const question = chatInput.trim();

    if (!question || chatLoading) return;

    const controller = new AbortController();
    chatRequestRef.current = controller;

    setChatMessages((previous) => [
      ...previous,
      { role: "user", text: question }
    ]);

    setChatInput("");
    setChatLoading(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/chat",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ question }),
          signal: controller.signal
        }
      );

      const data = await response.json();

      if (
        !response.ok ||
        !data.success ||
        !data.answer
      ) {
        throw new Error(
          data.error ||
          data.message ||
          "Unable to get an AI response."
        );
      }

      if (chatRequestRef.current === controller) {
        setChatMessages((previous) => [
          ...previous,
          { role: "assistant", text: data.answer }
        ]);
      }

    } catch (error) {
      if (error.name === "AbortError") {
        return;
      }

      console.error("AI Chat Error:", error);

      if (chatRequestRef.current === controller) {
        setChatMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: "Sorry, I couldn't connect to StudyMate AI. Please check that the backend is running and try again."
          }
        ]);
      }

    } finally {
      if (chatRequestRef.current === controller) {
        chatRequestRef.current = null;
        setChatLoading(false);
      }
    }
  };

  // MINIMIZE CHAT - KEEP CONVERSATION
  const handleMinimizeChat = () => {
    setChatMinimized(true);
    setChatMaximized(false);
  };

  // MAXIMIZE OR RESTORE CHAT
  const handleMaximizeChat = () => {
    setChatMaximized((previous) => !previous);
  };

  // OPEN OR RESTORE CHAT
  const handleOpenChat = () => {
    setChatOpen(true);
    setChatMinimized(false);
  };

  // CLOSE CHAT AND CLEAR CONVERSATION
  const handleCloseChat = () => {
    if (chatRequestRef.current) {
      chatRequestRef.current.abort();
      chatRequestRef.current = null;
    }

    setChatOpen(false);
    setChatMinimized(false);
    setChatMaximized(false);
    setChatMessages([INITIAL_CHAT_MESSAGE]);
    setChatInput("");
    setChatLoading(false);
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      handleCloseChat();

      await signOut(auth);

      setActivePage("dashboard");
      setAllStudyTasks([]);
      setProfilePhoto("");
      setProfileName("");
      setDashboardExams([]);

    } catch (error) {
      console.error("Logout error:", error);
      alert("Unable to log out. Please try again.");
    }
  };

  // SIDEBAR NAVIGATION
  const navigation = [
    { id: "profile", icon: "👤", label: "My Profile" },
    { id: "dashboard", icon: "🏠", label: "Dashboard" },
    { id: "notes", icon: "📝", label: "Notes Summary" },
    { id: "quiz", icon: "🧠", label: "Quiz Generator" },
    { id: "voice-tutor", icon: "🎙️", label: "AI Voice Tutor" },
    { id: "planner", icon: "📚", label: "Study Planner" },
    { id: "calendar", icon: "📅", label: "Calendar & Exams" },
    { id: "saved-notes", icon: "📂", label: "Saved Notes" },
    { id: "bin", icon: "🗑️", label: "Bin" },
    { id: "settings", icon: "⚙️", label: "Settings" }
  ];

  // AUTHENTICATION LOADING
  if (authLoading) {
    return (
      <div className="auth-loading">
        <h2>🎓 StudyMate AI</h2>
        <p>Loading your learning space...</p>
      </div>
    );
  }

  // SHOW LOGIN IF USER IS NOT LOGGED IN
  if (!user) {
    return <Login />;
  }

  // QUIZ GENERATOR PAGE
  if (activePage === "quiz") {
    return (
      <QuizGenerator
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // NOTES SUMMARY PAGE
  if (activePage === "notes") {
    return (
      <NotesSummary
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // SAVED NOTES PAGE
  if (activePage === "saved-notes") {
    return (
      <SavedNotes
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // BIN PAGE
  if (activePage === "bin") {
    return (
      <Bin
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // PROFILE PAGE
  if (activePage === "profile") {
    return (
      <Profile
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // CALENDAR & EXAMS PAGE
  if (activePage === "calendar") {
    return (
      <CalendarExams
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // SETTINGS PAGE
  if (activePage === "settings") {
    return (
      <Settings
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // STUDY PLANNER PAGE
  if (activePage === "planner") {
    return (
      <StudyPlanner
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // AI VOICE TUTOR PAGE
  if (activePage === "voice-tutor") {
    return (
      <VoiceTutor
        user={user}
        onBack={() => setActivePage("dashboard")}
      />
    );
  }

  // MAIN DASHBOARD
  return (
    <div className="app-layout">

      {/* LEFT SIDEBAR */}
      <aside className="sidebar">

        {/* BRAND */}
        <div className="brand">
          <span className="brand-icon">🎓</span>
          <h2>StudyMate AI</h2>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        {/* NAVIGATION */}
        <nav className="sidebar-nav">
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${
                activePage === item.id ? "active" : ""
              }`}
              onClick={() => setActivePage(item.id)}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* SIDEBAR BOTTOM */}
        <div className="sidebar-bottom">

          <div className="sidebar-help">
            <span>💡</span>
            <p>Keep learning. Keep growing!</p>
          </div>

          <p className="sidebar-footer">
            StudyMate AI © 2026
          </p>

          {/* LOGGED-IN USER DETAILS */}
          <div className="sidebar-user">

            <button
              type="button"
              className="sidebar-user-profile"
              onClick={() => setActivePage("profile")}
              title="Open My Profile"
            >
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt="Your profile"
                  className="sidebar-profile-photo"
                />
              ) : (
                <span className="sidebar-profile-placeholder">
                  👤
                </span>
              )}

              <span className="sidebar-user-info">
                <strong>
                  {profileName || user.displayName || "Student"}
                </strong>

                <small>
                  {user.email || user.phoneNumber || "Welcome!"}
                </small>
              </span>
            </button>

            <button
              className="logout-button"
              onClick={handleLogout}
            >
              🚪 Logout
            </button>

          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="dashboard-main">

        {/* DASHBOARD HEADER */}
        <header className="dashboard-header">

          <div>
            <p className="welcome-label">
              YOUR PERSONAL LEARNING SPACE
            </p>

            <h1>
              Welcome back, {profileName || user.displayName || "Student"}! 👋
            </h1>

            <p>
              Let's make today a productive learning day.
            </p>
          </div>

          {/* NOTIFICATIONS AND PROFILE */}
          <div className="dashboard-header-actions">

            <NotificationBell
              user={user}
              studyTasks={studyTasks}
              completedTasks={completedTasks}
              exams={exams}
              onNavigate={setActivePage}
            />

            <button
              className="header-profile"
              onClick={() => setActivePage("profile")}
              title="Open profile"
            >
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt="Profile"
                  className="header-profile-photo"
                />
              ) : (
                <span className="header-profile-placeholder">
                  👤
                </span>
              )}

              <span>
                {profileName || user.displayName || "Student"}
              </span>
            </button>

          </div>

        </header>

        {/* DASHBOARD PAGE */}
        {activePage === "dashboard" ? (

          <>

            {/* OVERVIEW CARDS */}
            <section className="overview-grid">

              <div className="overview-card purple-card">
                <span>📚</span>
                <p>Today's Study Plans</p>

                <h2>
                  {tasksLoading ? "..." : remainingTaskCount}
                </h2>

                <small>Tasks remaining</small>
              </div>

              <div className="overview-card orange-card">
                <span>📅</span>
                <p>Upcoming Exams</p>

                <h2>
                  {examsLoading ? "..." : exams.length}
                </h2>

                <small>Scheduled examinations</small>
              </div>

              <div className="overview-card blue-card">
                <span>✅</span>
                <p>Tasks Completed</p>

                <h2>
                  {tasksLoading ? "..." : completedTaskCount}
                </h2>

                <small>Today's progress</small>
              </div>

            </section>

            {/* REAL STUDY PLANS FROM FIRESTORE */}
            <section className="dashboard-section">

              <div className="section-heading">
                <div>
                  <h2>Today's Due Study Plans</h2>
                  <p>
                    Stay on track with your learning goals.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => setActivePage("planner")}
                >
                  View Study Planner →
                </button>
              </div>

              <div className="task-list">

                {tasksLoading ? (
                  <p>Loading your study plans...</p>
                ) : incompleteTodayStudyTasks.length === 0 ? (

                  <div className="no-exams-message">
                    <p>🎉 All study tasks completed for today!</p>

                    <button
                      className="text-button"
                      onClick={() => setActivePage("planner")}
                    >
                      View Study Planner →
                    </button>
                  </div>

                ) : (

                  incompleteTodayStudyTasks.map((task) => {

                    return (
                      <div className="task-item" key={task.id}>

                        <input
                          type="checkbox"
                          checked={false}
                          onChange={() => toggleTask(task)}
                          aria-label={`Mark ${task.taskName || "study task"} as completed`}
                        />

                        <div className="task-info">

                          <h3>
                            {task.taskName || "Study Task"}
                          </h3>

                          <p>
                            🕒 {formatTaskTime(task.startTime)}
                            {" · "}
                            {formatTaskDuration(task.duration)}
                          </p>

                          {task.subject && (
                            <small>
                              📘 {task.subject}
                            </small>
                          )}

                          <small>
                            {task.source === "AI"
                              ? "✨ AI Generated"
                              : "✍️ Manually Created"}
                          </small>

                        </div>

                        <span className="task-status pending">
                          Pending
                        </span>

                      </div>
                    );
                  })

                )}

              </div>
            </section>

            {/* UPCOMING EXAMS */}
            <section className="dashboard-section">

              <div className="section-heading">
                <div>
                  <h2>Upcoming Examinations</h2>
                  <p>
                    Prepare early and stay confident.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => setActivePage("calendar")}
                >
                  View Calendar →
                </button>
              </div>

              <div className="exam-list">

                {examsLoading ? (
                  <p>Loading your examinations...</p>
                ) : exams.length === 0 ? (
                  <div className="no-exams-message">
                    <p>📚 No upcoming examinations yet.</p>

                    <button
                      className="text-button"
                      onClick={() => setActivePage("calendar")}
                    >
                      + Add your first exam
                    </button>
                  </div>
                ) : (
                  exams.map((exam) => {
                    const examDate = new Date(
                      `${exam.date}T00:00:00`
                    );

                    const formattedDate = examDate.toLocaleDateString(
                      "en-GB",
                      {
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                      }
                    );

                    return (
                      <div className="exam-item" key={exam.id}>

                        <div className="exam-icon">
                          📝
                        </div>

                        <div className="exam-info">
                          <h3>{exam.subject}</h3>

                          <p>
                            {formattedDate} · {exam.time}
                          </p>

                          {exam.location && (
                            <small>📍 {exam.location}</small>
                          )}
                        </div>

                        <span className="exam-label">
                          Upcoming
                        </span>

                      </div>
                    );
                  })
                )}

              </div>
            </section>

            {/* QUICK ACCESS */}
            <section className="dashboard-section">

              <div className="section-heading">
                <div>
                  <h2>Quick Access</h2>
                  <p>
                    Continue your learning activities.
                  </p>
                </div>
              </div>

              <div className="quick-access-grid">

                <button onClick={() => setActivePage("notes")}>
                  📝
                  <span>Summarize Notes</span>
                </button>

                <button onClick={() => setActivePage("quiz")}>
                  🧠
                  <span>Practice Quiz</span>
                </button>

                <button onClick={() => setActivePage("planner")}>
                  📚
                  <span>Plan Studies</span>
                </button>

                <button onClick={() => setActivePage("calendar")}>
                  📅
                  <span>Add Exam</span>
                </button>

              </div>
            </section>

          </>

        ) : (

          /* COMING SOON PAGES */
          <section className="coming-soon">

            <div className="coming-soon-icon">
              {navigation.find(
                (item) => item.id === activePage
              )?.icon}
            </div>

            <h2>
              {navigation.find(
                (item) => item.id === activePage
              )?.label}
            </h2>

            <p>
              This section is our next development stage.
              We will build its features and connect it to the database.
            </p>

            <button
              onClick={() => setActivePage("dashboard")}
            >
              ← Back to Dashboard
            </button>

          </section>

        )}

      </main>

      {/* FLOATING AI CHAT */}
      <div className="ai-chat-container">

        {/* CHAT WINDOW - HIDDEN WHEN MINIMIZED */}
        {chatOpen && !chatMinimized && (

          <div
            className={`ai-chat-window ${
              chatMaximized ? "ai-chat-maximized" : ""
            }`}
          >

            {/* CHAT HEADER */}
            <div className="chat-header">

              <div className="chat-header-profile">

                <div className="chat-mascot">
                  👩‍🎓
                </div>

                <div className="chat-header-info">
                  <h3>StudyMate AI</h3>
                  <span>Your Learning Assistant</span>
                </div>

              </div>

              {/* MINIMIZE, MAXIMIZE AND CLOSE */}
              <div className="chat-header-controls">

                <button
                  type="button"
                  onClick={handleMinimizeChat}
                  title="Minimize chat"
                  aria-label="Minimize chat"
                >
                  −
                </button>

                <button
                  type="button"
                  onClick={handleMaximizeChat}
                  title={chatMaximized ? "Restore chat" : "Maximize chat"}
                  aria-label={chatMaximized ? "Restore chat" : "Maximize chat"}
                >
                  {chatMaximized ? "❐" : "□"}
                </button>

                <button
                  type="button"
                  onClick={handleCloseChat}
                  title="Close chat"
                  aria-label="Close chat"
                >
                  ×
                </button>

              </div>
            </div>

            {/* CHAT MESSAGES */}
            <div
              className="chat-body"
              ref={chatBodyRef}
              aria-live="polite"
            >

              {chatMessages.map((message, index) => (

                <div
                  key={`${message.role}-${index}`}
                  className={`chat-message-row ${
                    message.role === "user"
                      ? "user-chat-row"
                      : "assistant-chat-row"
                  }`}
                >

                  {message.role === "assistant" && (
                    <div className="chat-message-avatar">
                      👩‍🎓
                    </div>
                  )}

                  <div
                    className={
                      message.role === "user"
                        ? "user-message"
                        : "bot-message"
                    }
                  >
                    {message.text}
                  </div>

                </div>

              ))}

              {chatLoading && (
                <div className="chat-message-row assistant-chat-row">

                  <div className="chat-message-avatar">
                    👩‍🎓
                  </div>

                  <div className="bot-message typing-message">
                    StudyMate AI is thinking... 💭
                  </div>

                </div>
              )}

            </div>

            {/* CHAT INPUT */}
            <form
              className="chat-input-area"
              onSubmit={handleSendMessage}
            >

              <input
                type="text"
                placeholder="Ask me anything about your studies..."
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                disabled={chatLoading}
                aria-label="Type your study question"
              />

              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Send message"
              >
                {chatLoading ? "…" : "➤"}
              </button>

            </form>

          </div>

        )}

        {/* FLOATING CHAT LAUNCHER */}
        {(!chatOpen || chatMinimized) && (

          <button
            type="button"
            className="ai-chat-toggle"
            onClick={handleOpenChat}
            aria-label="Open StudyMate AI chat"
          >
            <span className="chat-toggle-mascot">👩‍🎓</span>
            <span>AI Study Chat</span>
            <span className="chat-toggle-arrow">⌃</span>
          </button>

        )}

      </div>

    </div>
  );
}

export default App;
