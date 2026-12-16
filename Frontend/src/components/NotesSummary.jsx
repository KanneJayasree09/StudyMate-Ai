
import { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth/mammoth.browser";

import { auth, db } from "../firebase";
import {
  addDoc,
  collection,
  serverTimestamp
} from "firebase/firestore";

import "./NotesSummary.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

function createBasicSummary(text) {
  const sentences = text
    .replace(/\s+/g, " ")
    .match(/[^.!?]+[.!?]+|[^.!?]+$/g);

  if (!sentences) return "No readable sentences were found.";

  const cleanSentences = sentences
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 20);

  if (!cleanSentences.length) return text.slice(0, 500);

  const words = text.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];
  const frequency = {};

  words.forEach((word) => {
    frequency[word] = (frequency[word] || 0) + 1;
  });

  const scored = cleanSentences.map((sentence, index) => {
    const sentenceWords =
      sentence.toLowerCase().match(/\b[a-z]{4,}\b/g) || [];

    const score = sentenceWords.reduce(
      (total, word) => total + (frequency[word] || 0),
      0
    );

    return { sentence, index, score };
  });

  return [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(5, cleanSentences.length))
    .sort((a, b) => a.index - b.index)
    .map((item) => item.sentence)
    .join(" ");
}

function NotesSummary({ onBack }) {
  const [file, setFile] = useState(null);
  const [pastedText, setPastedText] = useState("");
  const [summary, setSummary] = useState("");

  const [showTitleDialog, setShowTitleDialog] = useState(false);
  const [summaryTitle, setSummaryTitle] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // UPLOAD PDF OR DOCX
  const handleFileChange = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setError("");
    setMessage("");
    setSummary("");
    setPastedText("");
    setFile(selectedFile);
    setLoading(true);

    try {
      const extension = selectedFile.name
        .split(".")
        .pop()
        .toLowerCase();

      let extractedText = "";

      if (extension === "pdf") {
        const buffer = await selectedFile.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({
          data: new Uint8Array(buffer)
        }).promise;

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();

          extractedText +=
            content.items.map((item) => item.str).join(" ") + "\n\n";
        }
      } else if (extension === "docx") {
        const buffer = await selectedFile.arrayBuffer();

        const result = await mammoth.extractRawText({
          arrayBuffer: buffer
        });

        extractedText = result.value;
      } else {
        throw new Error("Please upload a PDF or DOCX file.");
      }

      if (!extractedText.trim()) {
        throw new Error("No readable text was found in this document.");
      }

      setSummary(createBasicSummary(extractedText));
      setMessage("Your document was uploaded and summarized!");
    } catch (err) {
      console.error("Document extraction error:", err);
      setError(err.message || "Unable to read this document.");
      setFile(null);
      setSummary("");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  // SUMMARIZE PASTED NOTES
  const handleGenerateSummary = () => {
    if (!pastedText.trim()) {
      setError("Please paste your notes first.");
      return;
    }

    setError("");
    setMessage("");
    setSummary(createBasicSummary(pastedText));
    setMessage("Your pasted notes have been summarized!");
  };

  // OPEN TITLE DIALOG
  const handleOpenSaveDialog = () => {
    if (!auth.currentUser) {
      setError("Please log in before saving your summary.");
      return;
    }

    if (!summary.trim()) {
      setError("Please generate a summary first.");
      return;
    }

    setSummaryTitle(
      file?.name.replace(/\.[^/.]+$/, "") || ""
    );

    setError("");
    setMessage("");
    setShowTitleDialog(true);
  };

  // SAVE SUMMARY TO FIRESTORE
  const handleConfirmSave = async (e) => {
    e.preventDefault();

    if (!summaryTitle.trim()) {
      setError("Please enter a title for your summary.");
      return;
    }

    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError("Your login session has expired. Please log in again.");
      setShowTitleDialog(false);
      return;
    }

    setSaving(true);
    setError("");

    try {
      await addDoc(
        collection(db, "users", currentUser.uid, "savedNotes"),
        {
          title: summaryTitle.trim(),
          summary: summary,
          sourceFile: file?.name || "",
          createdAt: serverTimestamp()
        }
      );

      setShowTitleDialog(false);
      setSummaryTitle("");
      setMessage("Your summary has been saved successfully!");

    } catch (err) {
      console.error("Saving summary error:", err);

      setError(
        `Firebase Error: ${err.code || "Unknown"} - ${err.message || "Unable to save."}`
      );
    } finally {
      setSaving(false);
    }
  };

  // CLEAR EVERYTHING
  const handleClear = () => {
    setFile(null);
    setPastedText("");
    setSummary("");
    setSummaryTitle("");
    setMessage("");
    setError("");
    setShowTitleDialog(false);
  };

  return (
    <div className="notes-summary-page">

      <div className="notes-summary-header">
        <button className="notes-back-button" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <h1>📝 Notes Summary</h1>
        <p>
          Upload your study materials or paste your notes to get a summary.
        </p>
      </div>

      <div className="notes-options-container">

        {/* UPLOAD OPTION */}
        <div className="notes-option-card">
          <div className="notes-option-heading">
            <span className="notes-option-icon">📂</span>
            <div>
              <h2>Upload Your Notes</h2>
              <p>Choose a PDF or Word document.</p>
            </div>
          </div>

          <label className="notes-upload-area">
            <span className="notes-upload-icon">📄</span>
            <strong>Choose a document</strong>
            <span>PDF or DOCX files</span>

            <input
              type="file"
              accept=".pdf,.docx"
              onChange={handleFileChange}
            />
          </label>

          {file && (
            <div className="notes-file-name">
              📄 {file.name}
            </div>
          )}

          <p className="notes-option-hint">
            Upload a document. Its summary will appear below.
          </p>
        </div>

        {/* PASTE OPTION */}
        <div className="notes-option-card">
          <div className="notes-option-heading">
            <span className="notes-option-icon">✍️</span>
            <div>
              <h2>Paste Your Notes</h2>
              <p>Copy and paste your study material here.</p>
            </div>
          </div>

          <textarea
            className="notes-textarea"
            placeholder="Paste your study notes here..."
            value={pastedText}
            onChange={(e) => {
              setPastedText(e.target.value);
              setFile(null);
              setSummary("");
              setMessage("");
              setError("");
            }}
            rows={10}
          />

          <div className="notes-character-count">
            {pastedText.length} characters
          </div>

          <button
            className="notes-generate-button"
            disabled={!pastedText.trim() || loading}
            onClick={handleGenerateSummary}
          >
            ✨ Generate Summary
          </button>
        </div>
      </div>

      {/* LOADING */}
      {loading && (
        <div className="notes-status">
          <p>Reading your document and preparing your summary...</p>
        </div>
      )}

      {/* SUCCESS */}
      {message && (
        <div className="notes-success">
          <span>✓</span> {message}
        </div>
      )}

      {/* ERROR */}
      {error && !showTitleDialog && (
        <div className="notes-error">
          {error}
        </div>
      )}

      {/* SUMMARY */}
      {summary && (
        <div className="notes-result-card">

          <div className="notes-result-heading">
            <div>
              <span className="notes-result-icon">✨</span>
              <h2>Your Study Summary</h2>
            </div>

            <span className="notes-result-label">
              Summary ready
            </span>
          </div>

          <div className="notes-summary-content">
            {summary}
          </div>

          <div className="notes-result-footer">
            <span>
              📚 Review your summary and prepare for your studies.
            </span>

            <div className="notes-result-actions">

              <button
                className="notes-save-button"
                onClick={handleOpenSaveDialog}
                disabled={saving}
              >
                💾 Save Summary
              </button>

              <button
                className="notes-clear-button"
                onClick={handleClear}
              >
                Clear Notes
              </button>

            </div>
          </div>
        </div>
      )}

      {/* CUSTOM TITLE DIALOG */}
      {showTitleDialog && (
        <div
          className="notes-title-overlay"
          onClick={() => {
            if (!saving) setShowTitleDialog(false);
          }}
        >
          <div
            className="notes-title-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="notes-dialog-icon">📚</div>

            <h2>Save Your Summary</h2>

            <p>
              Give your study summary a title so you can easily find it later.
            </p>

            <form onSubmit={handleConfirmSave}>

              <label htmlFor="summaryTitle">
                Summary Title
              </label>

              <input
                id="summaryTitle"
                type="text"
                placeholder="Example: JavaScript Revision"
                value={summaryTitle}
                onChange={(e) => setSummaryTitle(e.target.value)}
                autoFocus
                required
                maxLength={100}
              />

              {error && (
                <div className="notes-dialog-error">
                  {error}
                </div>
              )}

              <div className="notes-dialog-actions">

                <button
                  type="button"
                  className="notes-dialog-cancel"
                  onClick={() => setShowTitleDialog(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="notes-dialog-save"
                  disabled={saving || !summaryTitle.trim()}
                >
                  {saving ? "Saving..." : "💾 Save Notes"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default NotesSummary;
