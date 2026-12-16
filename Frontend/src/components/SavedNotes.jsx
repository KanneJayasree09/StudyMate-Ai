
import { useEffect, useState } from "react";
import { auth, db } from "../firebase";

import {
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  writeBatch,
  serverTimestamp
} from "firebase/firestore";

import "./SavedNotes.css";

function SavedNotes({ onBack }) {
  const [savedNotes, setSavedNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedNote, setSelectedNote] = useState(null);

  // DELETE CONFIRMATION
  const [deleteNoteId, setDeleteNoteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // FORMAT DATE AND TIME
  const formatDate = (timestamp) => {
    if (!timestamp) return "Date unavailable";

    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    return date.toLocaleString([], {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // LOAD SAVED NOTES FROM FIREBASE
  const loadSavedNotes = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError("Please log in to view your saved notes.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const notesRef = collection(
        db,
        "users",
        currentUser.uid,
        "savedNotes"
      );

      const notesQuery = query(
        notesRef,
        orderBy("createdAt", "desc")
      );

      const snapshot = await getDocs(notesQuery);

      const notes = snapshot.docs.map((note) => ({
        id: note.id,
        ...note.data()
      }));

      setSavedNotes(notes);

    } catch (err) {
      console.error("Loading saved notes error:", err);
      setError(
        `Unable to load saved notes: ${err.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  // LOAD NOTES WHEN PAGE OPENS
  useEffect(() => {
    loadSavedNotes();
  }, []);

  // OPEN DELETE CONFIRMATION
  const handleDelete = (noteId) => {
    setError("");
    setDeleteNoteId(noteId);
  };

  // MOVE SUMMARY TO BIN
  const confirmDelete = async () => {
    if (!deleteNoteId || deleting) return;

    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError("Please log in again to move this summary.");
      setDeleteNoteId(null);
      return;
    }

    const noteToDelete = savedNotes.find(
      (note) => note.id === deleteNoteId
    );

    if (!noteToDelete) {
      setError("Summary not found.");
      setDeleteNoteId(null);
      return;
    }

    setDeleting(true);
    setError("");

    try {
      // CREATE FIREBASE BATCH
      const batch = writeBatch(db);

      // BIN DOCUMENT REFERENCE
      const binRef = doc(
        db,
        "users",
        currentUser.uid,
        "bin",
        deleteNoteId
      );

      // ORIGINAL SAVED NOTE REFERENCE
      const savedNoteRef = doc(
        db,
        "users",
        currentUser.uid,
        "savedNotes",
        deleteNoteId
      );

      // COPY SUMMARY INTO BIN
      batch.set(binRef, {
        ...noteToDelete,
        deletedAt: serverTimestamp()
      });

      // REMOVE FROM SAVED NOTES
      batch.delete(savedNoteRef);

      // SAVE BOTH CHANGES TOGETHER
      await batch.commit();

      // UPDATE SCREEN
      setSavedNotes((previous) =>
        previous.filter((note) => note.id !== deleteNoteId)
      );

      if (selectedNote?.id === deleteNoteId) {
        setSelectedNote(null);
      }

      setDeleteNoteId(null);

    } catch (err) {
      console.error("Moving summary to Bin error:", err);

      setError(
        "Unable to move this summary to Bin. Please try again."
      );

      setDeleteNoteId(null);

    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="saved-notes-page">

      {/* HEADER */}
      <div className="saved-notes-header">

        <button
          className="saved-notes-back"
          onClick={onBack}
        >
          ← Back to Dashboard
        </button>

        <h1>📂 Saved Notes</h1>

        <p>
          All your saved study summaries are stored here.
        </p>

      </div>

      {/* SUMMARY COUNT */}
      <div className="saved-notes-count">

        <div>
          <span>📚</span>

          <div>
            <strong>{savedNotes.length}</strong>
            <p>Saved Summaries</p>
          </div>
        </div>

        <button
          className="saved-notes-refresh"
          onClick={loadSavedNotes}
          disabled={loading}
        >
          ↻ Refresh
        </button>

      </div>

      {/* LOADING */}
      {loading && (
        <div className="saved-notes-empty">
          <h2>Loading your notes...</h2>
          <p>Please wait a moment.</p>
        </div>
      )}

      {/* ERROR */}
      {error && (
        <div className="saved-notes-error">
          {error}
        </div>
      )}

      {/* NO NOTES */}
      {!loading && !error && savedNotes.length === 0 && (
        <div className="saved-notes-empty">

          <div>📂</div>

          <h2>No Saved Notes Yet</h2>

          <p>
            Your saved summaries will appear here.
            Go to Notes Summary and save your first summary.
          </p>

        </div>
      )}

      {/* SAVED NOTES LIST */}
      {!loading && savedNotes.length > 0 && (
        <div className="saved-notes-grid">

          {savedNotes.map((note) => (
            <div className="saved-note-card" key={note.id}>

              <div className="saved-note-card-top">

                <span className="saved-note-icon">
                  📘
                </span>

                <button
                  className="saved-note-delete"
                  onClick={() => handleDelete(note.id)}
                  title="Move summary to Bin"
                  aria-label={`Move ${note.title} to Bin`}
                >
                  🗑️
                </button>

              </div>

              <h2>{note.title}</h2>

              <p className="saved-note-preview">
                {note.summary}
              </p>

              <div className="saved-note-date">
                🕒 {formatDate(note.createdAt)}
              </div>

              {note.sourceFile && (
                <p className="saved-note-source">
                  📄 {note.sourceFile}
                </p>
              )}

              <button
                className="saved-note-open"
                onClick={() => setSelectedNote(note)}
              >
                Read Summary →
              </button>

            </div>
          ))}

        </div>
      )}

      {/* OPEN SUMMARY */}
      {selectedNote && (
        <div
          className="saved-note-overlay"
          onClick={() => setSelectedNote(null)}
        >

          <div
            className="saved-note-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              className="saved-note-close"
              onClick={() => setSelectedNote(null)}
            >
              ✕
            </button>

            <span className="saved-note-modal-icon">
              📘
            </span>

            <h2>{selectedNote.title}</h2>

            <p className="saved-note-modal-date">
              🕒 {formatDate(selectedNote.createdAt)}
            </p>

            <div className="saved-note-modal-content">
              {selectedNote.summary}
            </div>

            <button
              className="saved-note-modal-button"
              onClick={() => setSelectedNote(null)}
            >
              Close Summary
            </button>

          </div>
        </div>
      )}

      {/* CUSTOM DELETE CONFIRMATION */}
      {deleteNoteId && (
        <div
          className="delete-confirm-overlay"
          onClick={() => {
            if (!deleting) setDeleteNoteId(null);
          }}
        >

          <div
            className="delete-confirm-dialog"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="delete-confirm-icon">
              🗑️
            </div>

            <h2>Move to Bin?</h2>

            <p>
              Are you sure you want to move this summary
              to the Bin? You can restore it later.
            </p>

            <div className="delete-confirm-actions">

              <button
                className="delete-cancel-button"
                onClick={() => setDeleteNoteId(null)}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                className="delete-confirm-button"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? "Moving..." : "🗑️ Move to Bin"}
              </button>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default SavedNotes;
