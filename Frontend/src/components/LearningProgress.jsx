
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import "./LearningProgress.css";

const BADGE_LEVELS = [
  { count: 10, name: "Silver", icon: "🥈" },
  { count: 25, name: "Gold", icon: "🥇" },
  { count: 50, name: "Platinum", icon: "🏆" },
  { count: 100, name: "Diamond", icon: "💎" }
];

const getDate = (timestamp) => {
  if (!timestamp) return null;

  const date =
    typeof timestamp.toDate === "function"
      ? timestamp.toDate()
      : new Date(timestamp);

  return Number.isNaN(date.getTime()) ? null : date;
};

function LearningProgress({ user, variant = "profile" }) {
  const [quizResults, setQuizResults] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.uid) {
      setQuizResults([]);
      setCompletedTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    let quizzesLoaded = false;
    let tasksLoaded = false;

    const updateLoading = () => {
      if (quizzesLoaded && tasksLoaded) {
        setLoading(false);
      }
    };

    const quizRef = collection(
      db,
      "users",
      user.uid,
      "quizResults"
    );

    const taskRef = collection(
      db,
      "users",
      user.uid,
      "completedTasks"
    );

    const unsubscribeQuizzes = onSnapshot(
      quizRef,
      (snapshot) => {
        setQuizResults(
          snapshot.docs
            .map((item) => ({
              id: item.id,
              ...item.data()
            }))
            .filter((quiz) => quiz.status === "Completed")
        );

        quizzesLoaded = true;
        updateLoading();
      },
      (err) => {
        console.error("Quiz progress error:", err);
        setError("Unable to load quiz progress.");
        quizzesLoaded = true;
        updateLoading();
      }
    );

    const unsubscribeTasks = onSnapshot(
      taskRef,
      (snapshot) => {
        setCompletedTasks(
          snapshot.docs
            .map((item) => ({
              id: item.id,
              ...item.data()
            }))
            .filter((task) => task.completed === true)
        );

        tasksLoaded = true;
        updateLoading();
      },
      (err) => {
        console.error("Task progress error:", err);
        setError("Unable to load task progress.");
        tasksLoaded = true;
        updateLoading();
      }
    );

    return () => {
      unsubscribeQuizzes();
      unsubscribeTasks();
    };
  }, [user?.uid]);

  const quizzesCompleted = quizResults.length;
  const tasksCompleted = completedTasks.length;

  const successful = quizResults.filter(
    (quiz) => Number(quiz.scorePercentage || 0) >= 70
  ).length;

  const unsuccessful = quizzesCompleted - successful;

  const badgesEarned = BADGE_LEVELS.filter(
    (badge) => quizzesCompleted >= badge.count
  ).length;

  const studyGraph = useMemo(() => {
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - i);

      days.push({
        key: [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0")
        ].join("-"),
        label: date.toLocaleDateString(undefined, {
          weekday: "short"
        }),
        quizzes: 0,
        tasks: 0
      });
    }

    const findDay = (timestamp) => {
      const date = getDate(timestamp);
      if (!date) return null;

      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
      ].join("-");

      return days.find((day) => day.key === key);
    };

    quizResults.forEach((quiz) => {
      const day = findDay(quiz.completedAt);
      if (day) day.quizzes += 1;
    });

    completedTasks.forEach((task) => {
      const day = findDay(task.completedAt);
      if (day) day.tasks += 1;
    });

    return days;
  }, [quizResults, completedTasks]);

  const maxStudyValue = Math.max(
    1,
    ...studyGraph.map((day) => Math.max(day.quizzes, day.tasks))
  );

  const performanceResults = [...quizResults]
    .filter((quiz) => getDate(quiz.completedAt))
    .sort(
      (a, b) =>
        getDate(a.completedAt) - getDate(b.completedAt)
    )
    .slice(-7);

  if (loading) {
    return (
      <section className="learning-progress-section">
        <p className="learning-loading">
          Loading your learning progress...
        </p>
      </section>
    );
  }

  return (
    <section className="learning-progress-section">
      {variant === "profile" ? (
        <>
          <div className="learning-heading">
            <h2>My Learning Overview</h2>
            <p>
              Track your completed quizzes, study tasks and achievements.
            </p>
          </div>

          {error && <p className="learning-error">{error}</p>}

          <div className="learning-stat-grid">
            <article className="learning-stat-card">
              <span className="learning-stat-icon">🧠</span>
              <h3>{quizzesCompleted}</h3>
              <p>Quizzes Completed</p>
            </article>

            <article className="learning-stat-card">
              <span className="learning-stat-icon">✅</span>
              <h3>{tasksCompleted}</h3>
              <p>Tasks Completed</p>
            </article>

            <article className="learning-stat-card">
              <span className="learning-stat-icon">🏅</span>
              <h3>{badgesEarned}</h3>
              <p>Badges Earned</p>
            </article>
          </div>

          <div className="learning-chart-card">
            <div className="learning-chart-heading">
              <div>
                <h3>Study Progress</h3>
                <p>Your activity over the last 7 days</p>
              </div>
            </div>

            <div className="study-chart-legend">
              <span><i className="legend-quiz" /> Quizzes</span>
              <span><i className="legend-task" /> Tasks</span>
            </div>

            <div className="study-bar-chart">
              {studyGraph.map((day) => (
                <div className="study-chart-column" key={day.key}>
                  <div className="study-bars">
                    <div
                      className="study-bar quiz-bar"
                      style={{
                        height: `${(day.quizzes / maxStudyValue) * 100}%`
                      }}
                      title={`${day.quizzes} quizzes`}
                    />
                    <div
                      className="study-bar task-bar"
                      style={{
                        height: `${(day.tasks / maxStudyValue) * 100}%`
                      }}
                      title={`${day.tasks} tasks`}
                    />
                  </div>

                  <span>{day.label}</span>
                </div>
              ))}
            </div>

            {!studyGraph.some((day) => day.quizzes || day.tasks) && (
              <p className="learning-empty">
                Complete a quiz or study task to see your progress here.
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="learning-heading">
            <h2>My Quiz Achievements</h2>
            <p>
              Track your quiz results and unlock learning badges.
            </p>
          </div>

          {error && <p className="learning-error">{error}</p>}

          <div className="learning-stat-grid quiz-learning-stats">
            <article className="learning-stat-card">
              <span className="learning-stat-icon">🧠</span>
              <h3>{quizzesCompleted}</h3>
              <p>Quizzes Completed</p>
            </article>

            <article className="learning-stat-card">
              <span className="learning-stat-icon">🎯</span>
              <h3>{successful}</h3>
              <p>Successful</p>
            </article>

            <article className="learning-stat-card">
              <span className="learning-stat-icon">📖</span>
              <h3>{unsuccessful}</h3>
              <p>Unsuccessful</p>
            </article>

            <article className="learning-stat-card">
              <span className="learning-stat-icon">🏅</span>
              <h3>{badgesEarned}</h3>
              <p>Badges Earned</p>
            </article>
          </div>

          <div className="learning-chart-card">
            <div className="learning-chart-heading">
              <div>
                <h3>Quiz Performance</h3>
                <p>Your latest 7 completed quiz scores</p>
              </div>
            </div>

            {performanceResults.length === 0 ? (
              <p className="learning-empty">
                Complete your first quiz to see your performance graph.
              </p>
            ) : (
              <div className="performance-chart">
                {performanceResults.map((quiz) => {
                  const score = Math.max(
                    0,
                    Math.min(100, Number(quiz.scorePercentage || 0))
                  );

                  return (
                    <div
                      className="performance-column"
                      key={quiz.id}
                      title={`${quiz.topic || "Quiz"}: ${score}%`}
                    >
                      <strong>{score}%</strong>
                      <div className="performance-track">
                        <div
                          className="performance-fill"
                          style={{ height: `${score}%` }}
                        />
                      </div>
                      <span>
                        {(quiz.topic || "Quiz").slice(0, 10)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="my-badges-card">
            <div className="learning-chart-heading">
              <div>
                <h3>My Badges</h3>
                <p>Complete more quizzes to unlock new badges.</p>
              </div>
            </div>

            <div className="badge-milestone-grid">
              {BADGE_LEVELS.map((badge) => {
                const earned = quizzesCompleted >= badge.count;
                const remaining = Math.max(
                  0,
                  badge.count - quizzesCompleted
                );

                return (
                  <article
                    className={`badge-milestone ${
                      earned ? "badge-earned" : "badge-locked"
                    }`}
                    key={badge.name}
                  >
                    <div className="badge-milestone-icon">
                      {badge.icon}
                    </div>

                    <h4>{badge.name}</h4>
                    <strong>{badge.count} Quizzes</strong>

                    <span className="badge-status">
                      {earned
                        ? "✓ Earned"
                        : `${remaining} more to unlock`}
                    </span>
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default LearningProgress;
