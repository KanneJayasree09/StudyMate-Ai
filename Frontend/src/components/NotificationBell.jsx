
import "./NotificationBell.css";
import { useEffect, useMemo, useState } from "react";

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase";

function NotificationBell({
  user,
  studyTasks = [],
  completedTasks = [],
  exams = [],
  onNavigate,
}) {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const userId = user?.uid;

  // Keep dependency values stable.
  const taskSignature = useMemo(
    () =>
      JSON.stringify(
        studyTasks.map((task) => ({
          id: task.id,
          title: task.title,
        }))
      ),
    [studyTasks]
  );

  const completedSignature = useMemo(
    () => JSON.stringify([...completedTasks].sort()),
    [completedTasks]
  );

  const examSignature = useMemo(
    () =>
      JSON.stringify(
        exams.map((exam) => ({
          id: exam.id,
          subject: exam.subject,
          date:
            exam.date?.toDate?.()?.toISOString?.() ||
            String(exam.date || ""),
        }))
      ),
    [exams]
  );

  const completedSet = useMemo(
    () => new Set(completedTasks.map(String)),
    [completedTasks]
  );

  // Convert different date formats into JavaScript Date.
  const getExamDate = (dateValue) => {
    if (!dateValue) return null;

    if (typeof dateValue.toDate === "function") {
      return dateValue.toDate();
    }

    if (dateValue instanceof Date) {
      return dateValue;
    }

    const parsedDate = new Date(dateValue);

    return Number.isNaN(parsedDate.getTime())
      ? null
      : parsedDate;
  };

  // Create a safe Firestore document ID.
  const makeNotificationId = (type, id) =>
    `${type}_${encodeURIComponent(String(id))}`;

  // Listen to notifications belonging to the logged-in user.
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const notificationsRef = collection(
      db,
      "users",
      userId,
      "notifications"
    );

    const unsubscribe = onSnapshot(
      notificationsRef,
      (snapshot) => {
        const notificationList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        notificationList.sort((a, b) => {
          const timeA = a.createdAt?.toMillis?.() || 0;
          const timeB = b.createdAt?.toMillis?.() || 0;

          return timeB - timeA;
        });

        setNotifications(notificationList);
        setLoading(false);
      },
      (err) => {
        console.error("Notification listener error:", err);

        setError(
          `Unable to load notifications: ${err.code || err.message}`
        );

        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userId]);

  // Synchronize task and exam notifications together.
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    const syncNotifications = async () => {
      try {
        setError("");

        const notificationsRef = collection(
          db,
          "users",
          userId,
          "notifications"
        );

        const snapshot = await getDocs(notificationsRef);

        const existingIds = new Set(
          snapshot.docs.map((item) => item.id)
        );

        const activeNotificationIds = new Set();
        const batch = writeBatch(db);

        // -------------------------------
        // STUDY TASK NOTIFICATIONS
        // -------------------------------

        for (const task of studyTasks) {
          if (!task.id || !task.title) continue;

          if (completedSet.has(String(task.id))) continue;

          const notificationId = makeNotificationId(
            "task",
            task.id
          );

          activeNotificationIds.add(notificationId);

          const notificationRef = doc(
            db,
            "users",
            userId,
            "notifications",
            notificationId
          );

          const notificationData = {
            type: "task",
            title: "Incomplete Study Task",
            message: `You still need to complete "${task.title}".`,
            targetPage: "planner",
            relatedId: String(task.id),
            updatedAt: serverTimestamp(),
          };

          if (!existingIds.has(notificationId)) {
            batch.set(notificationRef, {
              ...notificationData,
              isRead: false,
              createdAt: serverTimestamp(),
            });
          } else {
            // Preserve the existing read status and creation date.
            batch.set(notificationRef, notificationData, {
              merge: true,
            });
          }
        }

        // -------------------------------
        // UPCOMING EXAM NOTIFICATIONS
        // -------------------------------

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const sevenDaysLater = new Date(today);
        sevenDaysLater.setDate(today.getDate() + 7);

        for (const exam of exams) {
          if (!exam.id || !exam.date) continue;

          const examDate = getExamDate(exam.date);

          if (!examDate) {
            console.warn("Invalid exam date:", exam);
            continue;
          }

          examDate.setHours(0, 0, 0, 0);

          const isUpcoming =
            examDate >= today && examDate <= sevenDaysLater;

          if (!isUpcoming) continue;

          const notificationId = makeNotificationId(
            "exam",
            exam.id
          );

          activeNotificationIds.add(notificationId);

          const notificationRef = doc(
            db,
            "users",
            userId,
            "notifications",
            notificationId
          );

          const formattedDate = examDate.toLocaleDateString(
            "en-GB",
            {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }
          );

          const notificationData = {
            type: "exam",
            title: "Upcoming Exam",
            message: `${exam.subject || "Your exam"} is scheduled for ${formattedDate}.`,
            targetPage: "calendar",
            relatedId: String(exam.id),
            updatedAt: serverTimestamp(),
          };

          if (!existingIds.has(notificationId)) {
            batch.set(notificationRef, {
              ...notificationData,
              isRead: false,
              createdAt: serverTimestamp(),
            });
          } else {
            // Do not reset isRead when updating an existing exam.
            batch.set(notificationRef, notificationData, {
              merge: true,
            });
          }
        }

        // -------------------------------
        // REMOVE OLD NOTIFICATIONS
        // -------------------------------

        for (const item of snapshot.docs) {
          const notification = item.data();

          if (
            (notification.type === "task" ||
              notification.type === "exam") &&
            !activeNotificationIds.has(item.id)
          ) {
            batch.delete(item.ref);
          }
        }

        if (cancelled) return;

        await batch.commit();
      } catch (err) {
        console.error("Notification synchronization failed:", {
          code: err.code,
          message: err.message,
          error: err,
        });

        if (!cancelled) {
          setError(
            `Unable to update notifications: ${err.code || err.message}`
          );
        }
      }
    };

    syncNotifications();

    return () => {
      cancelled = true;
    };
  }, [
    userId,
    taskSignature,
    completedSignature,
    examSignature,
  ]);

  // Count unread notifications.
  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  // Mark one notification as read.
  const markAsRead = async (notificationId) => {
    if (!userId) return;

    try {
      const notificationRef = doc(
        db,
        "users",
        userId,
        "notifications",
        notificationId
      );

      await updateDoc(notificationRef, {
        isRead: true,
      });
    } catch (err) {
      console.error("Unable to mark notification as read:", err);

      setError(
        `Unable to update notification: ${err.code || err.message}`
      );
    }
  };

  // Mark all notifications as read.
  const markAllAsRead = async () => {
    if (!userId || notifications.length === 0) return;

    try {
      const batch = writeBatch(db);

      notifications
        .filter((notification) => !notification.isRead)
        .forEach((notification) => {
          const notificationRef = doc(
            db,
            "users",
            userId,
            "notifications",
            notification.id
          );

          batch.update(notificationRef, {
            isRead: true,
          });
        });

      await batch.commit();
    } catch (err) {
      console.error("Unable to mark all as read:", err);

      setError(
        `Unable to update notifications: ${err.code || err.message}`
      );
    }
  };

  // Delete one notification.
  const deleteNotification = async (notificationId) => {
    if (!userId) return;

    try {
      await deleteDoc(
        doc(
          db,
          "users",
          userId,
          "notifications",
          notificationId
        )
      );
    } catch (err) {
      console.error("Unable to delete notification:", err);

      setError(
        `Unable to delete notification: ${err.code || err.message}`
      );
    }
  };

  // Delete all notifications.
  const clearAllNotifications = async () => {
    if (!userId || notifications.length === 0) return;

    try {
      const batch = writeBatch(db);

      notifications.forEach((notification) => {
        const notificationRef = doc(
          db,
          "users",
          userId,
          "notifications",
          notification.id
        );

        batch.delete(notificationRef);
      });

      await batch.commit();
    } catch (err) {
      console.error("Unable to clear notifications:", err);

      setError(
        `Unable to clear notifications: ${err.code || err.message}`
      );
    }
  };

  // Navigate when a notification is clicked.
  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }

    if (notification.targetPage && onNavigate) {
      onNavigate(notification.targetPage);
    }

    setIsOpen(false);
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case "task":
        return "📚";
      case "exam":
        return "📝";
      case "quiz":
        return "🎯";
      default:
        return "🔔";
    }
  };

  const formatNotificationTime = (timestamp) => {
    if (!timestamp?.toDate) return "";

    return timestamp.toDate().toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!userId) return null;

  return (
    <div className="notification-container">
      {/* Notification bell */}
      <button
        type="button"
        className="notification-bell-button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label="Open notifications"
        aria-expanded={isOpen}
      >
        <span className="notification-bell-icon">🔔</span>

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          {/* Click outside to close */}
          <div
            className="notification-backdrop"
            onClick={() => setIsOpen(false)}
          />

          {/* Actual notification panel */}
          <div className="notification-dropdown">
            <div className="notification-header">
              <div>
                <h3>Notifications</h3>

                <p>
                  {unreadCount > 0
                    ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`
                    : "You're all caught up!"}
                </p>
              </div>

              <button
                type="button"
                className="notification-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
              >
                ×
              </button>
            </div>

            {error && (
              <div className="notification-error">
                {error}
              </div>
            )}

            {notifications.length > 0 && (
              <div className="notification-actions">
                <button
                  type="button"
                  onClick={markAllAsRead}
                  disabled={unreadCount === 0}
                >
                  Mark all as read
                </button>

                <button
                  type="button"
                  onClick={clearAllNotifications}
                >
                  Clear all
                </button>
              </div>
            )}

            <div className="notification-list">
              {loading ? (
                <div className="notification-empty">
                  Loading notifications...
                </div>
              ) : notifications.length === 0 ? (
                <div className="notification-empty">
                  <div className="notification-empty-icon">
                    🔔
                  </div>

                  <h4>No notifications yet</h4>

                  <p>
                    Your study reminders and exam alerts will appear here.
                  </p>
                </div>
              ) : (
                notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`notification-item ${
                      notification.isRead ? "read" : "unread"
                    }`}
                  >
                    <button
                      type="button"
                      className="notification-item-content"
                      onClick={() =>
                        handleNotificationClick(notification)
                      }
                    >
                      <span className="notification-item-icon">
                        {getNotificationIcon(notification.type)}
                      </span>

                      <span className="notification-item-text">
                        <strong>{notification.title}</strong>

                        <span>{notification.message}</span>

                        <small>
                          {formatNotificationTime(
                            notification.createdAt
                          )}
                        </small>
                      </span>

                      {!notification.isRead && (
                        <span className="notification-unread-dot" />
                      )}
                    </button>

                    <button
                      type="button"
                      className="notification-delete"
                      onClick={() =>
                        deleteNotification(notification.id)
                      }
                      aria-label="Delete notification"
                      title="Delete notification"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="notification-footer">
              StudyMate AI · Stay on track with your learning!
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default NotificationBell;
