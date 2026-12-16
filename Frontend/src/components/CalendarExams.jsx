
import { useState, useEffect, useMemo } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp
} from "firebase/firestore";

import { db } from "../firebase";
import "./CalendarExams.css";

function CalendarExams({ user, onBack }) {
  const today = new Date();

  const [currentMonth, setCurrentMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const [selectedDate, setSelectedDate] = useState(
    formatDate(today)
  );

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  const [formData, setFormData] = useState({
    subject: "",
    date: formatDate(today),
    time: "10:00",
    location: "",
    notes: ""
  });

  function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  // LOAD EXAMS FROM FIRESTORE
  useEffect(() => {
    if (!user?.uid) return;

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

        setExams(examList);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Exam loading error:", err);
        setError("Unable to load exams. Please try again.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // CALENDAR DETAILS
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Monday-first calendar
  const startingDay = (firstDay + 6) % 7;

  const calendarDays = [
    ...Array(startingDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ];

  const monthName = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric"
  });

  // EXAMS FOR SELECTED DATE
  const selectedExams = exams.filter(
    (exam) => exam.date === selectedDate
  );

  // UPCOMING EXAMS
  const upcomingExams = useMemo(() => {
    const todayString = formatDate(new Date());

    return exams.filter(
      (exam) => exam.date >= todayString
    );
  }, [exams]);

  // CHANGE MONTH
  const changeMonth = (amount) => {
    setCurrentMonth(
      new Date(year, month + amount, 1)
    );
  };

  // OPEN ADD FORM
  const openAddForm = () => {
    setEditingExam(null);

    setFormData({
      subject: "",
      date: selectedDate,
      time: "10:00",
      location: "",
      notes: ""
    });

    setError("");
    setShowForm(true);
  };

  // OPEN EDIT FORM
  const openEditForm = (exam) => {
    setEditingExam(exam);

    setFormData({
      subject: exam.subject || "",
      date: exam.date || selectedDate,
      time: exam.time || "10:00",
      location: exam.location || "",
      notes: exam.notes || ""
    });

    setError("");
    setShowForm(true);
  };

  // HANDLE FORM INPUT
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // SAVE OR UPDATE EXAM
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!user?.uid) {
      setError("Please log in to save your exam.");
      return;
    }

    if (!formData.subject.trim() || !formData.date || !formData.time) {
      setError("Please fill in all required fields.");
      return;
    }

    if (formData.date < formatDate(new Date())) {
      setError("Please select today or a future date.");
      return;
    }

    try {
      setError("");

      const examsRef = collection(
        db,
        "users",
        user.uid,
        "exams"
      );

      const examData = {
        subject: formData.subject.trim(),
        date: formData.date,
        time: formData.time,
        location: formData.location.trim(),
        notes: formData.notes.trim(),
        updatedAt: serverTimestamp()
      };

      if (editingExam) {
        await updateDoc(
          doc(db, "users", user.uid, "exams", editingExam.id),
          examData
        );
      } else {
        await addDoc(examsRef, {
          ...examData,
          createdAt: serverTimestamp()
        });
      }

      setShowForm(false);
      setEditingExam(null);

    } catch (err) {
      console.error("Saving exam error:", err);
      setError("Unable to save exam. Please try again.");
    }
  };

  // DELETE EXAM
  const handleDelete = async (examId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this exam?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(
        doc(db, "users", user.uid, "exams", examId)
      );
    } catch (err) {
      console.error("Deleting exam error:", err);
      setError("Unable to delete exam.");
    }
  };

  // COUNTDOWN
  const getCountdown = (date, time) => {
    const [hours, minutes] = (time || "00:00")
      .split(":")
      .map(Number);

    const examDate = new Date(`${date}T00:00:00`);
    examDate.setHours(hours, minutes, 0, 0);

    const difference = examDate.getTime() - Date.now();

    if (difference < 0) return "Completed";

    const days = Math.floor(difference / 86400000);
    const hoursLeft = Math.floor(
      (difference % 86400000) / 3600000
    );

    if (days === 0) return `Today · ${hoursLeft}h left`;

    if (days === 1) return "Tomorrow";

    return `${days} days left`;
  };

  const formatDisplayDate = (date) => {
    if (!date) return "";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-GB",
      {
        day: "numeric",
        month: "long",
        year: "numeric"
      }
    );
  };

  return (
    <div className="calendar-page">

      {/* HEADER */}
      <header className="calendar-header">

        <div>
          <p className="calendar-eyebrow">
            STUDYMATE AI / ACADEMIC PLANNER
          </p>

          <h1>Calendar & Exams 📅</h1>

          <p>
            Organize your examination schedule and stay prepared.
          </p>
        </div>

        <button className="calendar-back-btn" onClick={onBack}>
          ← Dashboard
        </button>

      </header>

      {/* STATISTICS */}
      <section className="calendar-stats">

        <div className="calendar-stat-card">
          <span>📝</span>
          <div>
            <h2>{exams.length}</h2>
            <p>Total Exams</p>
          </div>
        </div>

        <div className="calendar-stat-card">
          <span>⏳</span>
          <div>
            <h2>{upcomingExams.length}</h2>
            <p>Upcoming Exams</p>
          </div>
        </div>

        <div className="calendar-stat-card">
          <span>📆</span>
          <div>
            <h2>
              {exams.filter(
                (exam) => exam.date === formatDate(today)
              ).length}
            </h2>
            <p>Today's Exams</p>
          </div>
        </div>

      </section>

      {/* CALENDAR AND EXAM DETAILS */}
      <section className="calendar-content">

        {/* MONTHLY CALENDAR */}
        <div className="calendar-card">

          <div className="calendar-month-header">

            <div>
              <h2>{monthName}</h2>
              <p>Manage your academic schedule</p>
            </div>

            <div className="calendar-month-controls">
              <button onClick={() => changeMonth(-1)}>‹</button>
              <button onClick={() => changeMonth(1)}>›</button>
            </div>

          </div>

          <div className="calendar-weekdays">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (day) => (
                <div key={day}>{day}</div>
              )
            )}
          </div>

          <div className="calendar-days">

            {calendarDays.map((day, index) => {
              if (!day) {
                return (
                  <div
                    className="calendar-empty-day"
                    key={`empty-${index}`}
                  />
                );
              }

              const dateString = formatDate(
                new Date(year, month, day)
              );

              const isToday = dateString === formatDate(today);
              const isSelected = dateString === selectedDate;

              const hasExam = exams.some(
                (exam) => exam.date === dateString
              );

              return (
                <button
                  key={dateString}
                  className={`calendar-day
                    ${isToday ? "today" : ""}
                    ${isSelected ? "selected" : ""}
                    ${hasExam ? "has-exam" : ""}
                  `}
                  onClick={() => setSelectedDate(dateString)}
                >
                  <span>{day}</span>

                  {hasExam && (
                    <span className="calendar-event-dot" />
                  )}

                </button>
              );
            })}

          </div>

          <div className="calendar-legend">
            <span><i className="today-dot" /> Today</span>
            <span><i className="exam-dot" /> Exam scheduled</span>
          </div>

          <button
            className="calendar-today-btn"
            onClick={() => {
              setCurrentMonth(
                new Date(today.getFullYear(), today.getMonth(), 1)
              );
              setSelectedDate(formatDate(today));
            }}
          >
            Go to Today
          </button>

        </div>

        {/* SELECTED DATE DETAILS */}
        <div className="calendar-card selected-date-card">

          <div className="selected-date-heading">
            <div>
              <p>SELECTED DATE</p>
              <h2>{formatDisplayDate(selectedDate)}</h2>
            </div>

            <span>📅</span>
          </div>

          <button
            className="add-exam-btn"
            onClick={openAddForm}
          >
            + Add New Exam
          </button>

          <div className="selected-exam-list">

            {selectedExams.length === 0 ? (
              <div className="no-exams">
                <span>📭</span>
                <h3>No exams scheduled</h3>
                <p>Add an exam for this date.</p>
              </div>
            ) : (

              selectedExams.map((exam) => (
                <div className="selected-exam-item" key={exam.id}>

                  <div className="selected-exam-icon">
                    📝
                  </div>

                  <div className="selected-exam-info">
                    <h3>{exam.subject}</h3>
                    <p>🕒 {exam.time}</p>

                    {exam.location && (
                      <p>📍 {exam.location}</p>
                    )}

                    {exam.notes && (
                      <p>{exam.notes}</p>
                    )}

                    <span>
                      {getCountdown(exam.date, exam.time)}
                    </span>
                  </div>

                  <div className="exam-actions">
                    <button
                      onClick={() => openEditForm(exam)}
                      title="Edit exam"
                    >
                      ✏️
                    </button>

                    <button
                      onClick={() => handleDelete(exam.id)}
                      title="Delete exam"
                    >
                      🗑️
                    </button>
                  </div>

                </div>
              ))

            )}

          </div>

        </div>

      </section>

      {/* UPCOMING EXAMINATIONS */}
      <section className="calendar-card upcoming-section">

        <div className="upcoming-heading">
          <div>
            <h2>Upcoming Examinations</h2>
            <p>Your examination schedule at a glance.</p>
          </div>

          <span>🎓</span>
        </div>

        {loading ? (
          <p className="calendar-message">Loading exams...</p>
        ) : upcomingExams.length === 0 ? (
          <div className="no-upcoming-exams">
            <span>📚</span>
            <p>No upcoming examinations. Add your first exam!</p>
          </div>
        ) : (

          <div className="upcoming-exam-list">

            {upcomingExams.map((exam) => (
              <div className="upcoming-exam-item" key={exam.id}>

                <div className="upcoming-date-box">
                  <strong>
                    {new Date(
                      `${exam.date}T00:00:00`
                    ).getDate()}
                  </strong>

                  <span>
                    {new Date(
                      `${exam.date}T00:00:00`
                    ).toLocaleDateString("en-US", {
                      month: "short"
                    })}
                  </span>
                </div>

                <div className="upcoming-exam-info">
                  <h3>{exam.subject}</h3>
                  <p>
                    {formatDisplayDate(exam.date)} · {exam.time}
                  </p>
                </div>

                <span className="countdown-label">
                  {getCountdown(exam.date, exam.time)}
                </span>

                <button
                  className="upcoming-edit-btn"
                  onClick={() => openEditForm(exam)}
                >
                  Edit
                </button>

              </div>
            ))}

          </div>

        )}

      </section>

      {/* ADD / EDIT EXAM POPUP */}
      {showForm && (

        <div
          className="exam-modal-overlay"
          onClick={() => setShowForm(false)}
        >

          <div
            className="exam-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="exam-modal-header">
              <div>
                <p>EXAMINATION MANAGEMENT</p>

                <h2>
                  {editingExam ? "Edit Examination" : "Add New Exam"}
                </h2>
              </div>

              <button onClick={() => setShowForm(false)}>
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <label>Subject Name *</label>
              <input
                type="text"
                name="subject"
                placeholder="e.g. Java Programming"
                value={formData.subject}
                onChange={handleChange}
                required
              />

              <div className="exam-form-row">

                <div>
                  <label>Exam Date *</label>
                  <input
                    type="date"
                    name="date"
                    min={formatDate(new Date())}
                    value={formData.date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div>
                  <label>Exam Time *</label>
                  <input
                    type="time"
                    name="time"
                    value={formData.time}
                    onChange={handleChange}
                    required
                  />
                </div>

              </div>

              <label>Location / Room</label>
              <input
                type="text"
                name="location"
                placeholder="e.g. Room 204"
                value={formData.location}
                onChange={handleChange}
              />

              <label>Additional Notes</label>
              <textarea
                name="notes"
                placeholder="Add exam instructions or reminders..."
                value={formData.notes}
                onChange={handleChange}
                rows="3"
              />

              {error && (
                <p className="calendar-error">{error}</p>
              )}

              <div className="exam-modal-actions">

                <button
                  type="button"
                  className="cancel-exam-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="save-exam-btn"
                >
                  {editingExam ? "Update Exam" : "Save Exam"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {error && !showForm && (
        <p className="calendar-error">{error}</p>
      )}

    </div>
  );
}

export default CalendarExams;
