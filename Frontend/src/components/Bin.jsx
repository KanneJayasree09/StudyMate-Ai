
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

import "./Bin.css";

function Bin({ onBack }) {
  const [binNotes, setBinNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedNote, setSelectedNote] = useState(null);
  const [deleteNoteId, setDeleteNoteId] = useState(null);
  const [processing, setProcessing] = useState(false);

  const loadBin = async () => {
    try {
      const user = auth.currentUser;

      if (!user) return;

      const binRef = collection(db, "users", user.uid, "bin");
      const q = query(binRef, orderBy("deletedAt", "desc"));
      const snapshot = await getDocs(q);

      setBinNotes(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }))
      );
    } catch (err) {
      console.error("Error loading Bin:", err);
      setError("Unable to load Bin. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBin();
  }, []);

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Recently deleted";

    return timestamp.toDate().toLocaleString();
  };

  const restoreNote = async (noteId) => {
    const user = auth.currentUser;
    if (!user || processing) return;

    const note = binNotes.find((item) => item.id === noteId);
    if (!note) return;

    setProcessing(true);
    setError("");

    try {
      const batch = writeBatch(db);

      const savedNoteRef = doc(
        db,
        "users",
        user.uid,
        "savedNotes",
        noteId
      );

      const binNoteRef = doc(
        db,
        "users",
        user.uid,
        "bin",
        noteId
      );

      const { deletedAt, ...restoredNote } = note;

      batch.set(savedNoteRef, {
        ...restoredNote,
        restoredAt: serverTimestamp()
      });

      batch.delete(binNoteRef);

      await batch.commit();

      setBinNotes((previous) =>
        previous.filter((item) => item.id !== noteId)
      );

      setSelectedNote(null);
    } catch (err) {
      console.error("Error restoring note:", err);
      setError("Unable to restore this note. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const permanentlyDeleteNote = async () => {
    const user = auth.currentUser;
    if (!user || !deleteNoteId || processing) return;

    setProcessing(true);
    setError("");

    try {
      const batch = writeBatch(db);

      const noteRef = doc(
        db,
        "users",
        user.uid,
        "bin",
        deleteNoteId
      );

      batch.delete(noteRef);
      await batch.commit();

      setBinNotes((previous) =>
        previous.filter((item) => item.id !== deleteNoteId)
      );

      setDeleteNoteId(null);
      setSelectedNote(null);
    } catch (err) {
      console.error("Error permanently deleting note:", err);
      setError("Unable to permanently delete this note.");
    } finally {
      setProcessing(false);
    }
  };

  const emptyBin = async () => {
    const user = auth.currentUser;
    if (!user || processing || binNotes.length === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to permanently delete all notes in Bin?"
    );

    if (!confirmed) return;

    setProcessing(true);
    setError("");

    try {
      // Firestore batches support a maximum of 500 operations.
      for (let i = 0; i < binNotes.length; i += 500) {
        const batch = writeBatch(db);

        binNotes.slice(i, i + 500).forEach((note) => {
          batch.delete(
            doc(db, "users", user.uid, "bin", note.id)
          );
        });

        await batch.commit();
      }

      setBinNotes([]);
      setSelectedNote(null);
      setDeleteNoteId(null);
    } catch (err) {
      console.error("Error emptying Bin:", err);
      setError("Unable to empty Bin. Please try again.");
      await loadBin();
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="bin-page">
        <p>Loading Bin...</p>
      </div>
    );
  }

  return (
    <div className="bin-page">
      <div className="bin-header">
        <div>
          <h1>🗑️ Bin</h1>
          <p>Deleted notes are kept here until you restore or permanently delete them.</p>
        </div>

        <button className="bin-back-button" onClick={onBack}>
          ← Back
        </button>
      </div>

      {error && <div className="bin-error">{error}</div>}

      <div className="bin-toolbar">
        <span>{binNotes.length} deleted note(s)</span>

        <button
          className="bin-empty-button"
          onClick={emptyBin}
          disabled={processing || binNotes.length === 0}
        >
          Empty Bin
        </button>
      </div>

      {binNotes.length === 0 ? (
        <div className="bin-empty-state">
          <div className="bin-empty-icon">🗑️</div>
          <h2>Your Bin is empty</h2>
          <p>Notes you delete from Saved Notes will appear here.</p>
        </div>
      ) : (
        <div className="bin-notes-grid">
          {binNotes.map((note) => (
            <div className="bin-note-card" key={note.id}>
              <h3>{note.title || "Untitled Note"}</h3>

              <p className="bin-note-preview">
                {(note.summary || "").slice(0, 150)}
                {(note.summary || "").length > 150 ? "..." : ""}
              </p>

              <p className="bin-date">
                Deleted: {formatDate(note.deletedAt)}
              </p>

              <div className="bin-card-actions">
                <button
                  className="bin-view-button"
                  onClick={() => setSelectedNote(note)}
                >
                  View
                </button>

                <button
                  className="bin-restore-button"
                  onClick={() => restoreNote(note.id)}
                  disabled={processing}
                >
                  Restore
                </button>

                <button
                  className="bin-delete-button"
                  onClick={() => setDeleteNoteId(note.id)}
                  disabled={processing}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedNote && (
        <div
          className="bin-modal-overlay"
          onClick={() => setSelectedNote(null)}
        >
          <div
            className="bin-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="bin-modal-close"
              onClick={() => setSelectedNote(null)}
            >
              ×
            </button>

            <h2>{selectedNote.title || "Untitled Note"}</h2>

            <div className="bin-modal-content">
              {selectedNote.summary}
            </div>

            <button
              className="bin-restore-button"
              onClick={() => restoreNote(selectedNote.id)}
              disabled={processing}
            >
              Restore Note
            </button>
          </div>
        </div>
      )}

      {deleteNoteId && (
        <div className="bin-modal-overlay">
          <div className="bin-confirm-dialog">
            <div className="bin-confirm-icon">⚠️</div>
            <h2>Delete Permanently?</h2>
            <p>This note will be permanently deleted. You cannot restore it later.</p>

            <div className="bin-confirm-actions">
              <button
                className="bin-cancel-button"
                onClick={() => setDeleteNoteId(null)}
                disabled={processing}
              >
                Cancel
              </button>

              <button
                className="bin-delete-button"
                onClick={permanentlyDeleteNote}
                disabled={processing}
              >
                {processing ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Bin;
