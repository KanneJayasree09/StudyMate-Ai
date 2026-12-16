
import { useEffect, useState } from "react";

import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import { db } from "../firebase";
import "./Settings.css";

/* =========================================
   READY-MADE BACKGROUND IMAGES
========================================= */

const themeImages = [
  {
    id: "study",
    name: "Study Desk",
    url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200"
  },
  {
    id: "nature",
    name: "Nature",
    url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1200"
  },
  {
    id: "mountains",
    name: "Mountains",
    url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200"
  },
  {
    id: "lavender",
    name: "Lavender",
    url: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1200"
  },
  {
    id: "ocean",
    name: "Ocean",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200"
  },
  {
    id: "flowers",
    name: "Flowers",
    url: "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1200"
  },
  {
    id: "library",
    name: "Library",
    url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=1200"
  },
  {
    id: "coffee",
    name: "Coffee & Books",
    url: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200"
  },
  {
    id: "sky",
    name: "Blue Sky",
    url: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1200"
  },
  {
    id: "workspace",
    name: "Workspace",
    url: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1200"
  }
];

/* =========================================
   SETTINGS COMPONENT
========================================= */

function Settings({ user, onBack, onApply }) {

  const [mode, setMode] = useState("light");

  const [backgroundImage, setBackgroundImage] = useState("");

  const [backgroundName, setBackgroundName] = useState("");

  const [customImage, setCustomImage] = useState("");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  /* =========================================
     LOAD PERSONAL THEME SETTINGS
  ========================================= */

  useEffect(() => {

    if (!user?.uid) {
      setLoading(false);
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

          const saved = snapshot.data();

          setMode(saved.mode || "light");

          setBackgroundImage(
            saved.backgroundImage || ""
          );

          setBackgroundName(
            saved.backgroundName || ""
          );

          setCustomImage(
            saved.customImage || ""
          );

        } else {

          setMode("light");
          setBackgroundImage("");
          setBackgroundName("");
          setCustomImage("");

        }

        setLoading(false);
      },

      (err) => {

        console.error("Theme loading error:", err);

        setError(
          "Unable to load your theme settings."
        );

        setLoading(false);
      }
    );

    return () => unsubscribe();

  }, [user?.uid]);

  /* =========================================
     SELECT LIGHT OR DARK MODE
  ========================================= */

  const selectMode = (selectedMode) => {

    setMode(selectedMode);

    setMessage("");
    setError("");

  };

  /* =========================================
     SELECT NO BACKGROUND
  ========================================= */

  const selectNoBackground = () => {

    setBackgroundImage("");

    setBackgroundName("");

    setCustomImage("");

    setMessage("");

    setError("");

  };

  /* =========================================
     SELECT READY-MADE IMAGE
  ========================================= */

  const selectImage = (image) => {

    setBackgroundImage(image.url);

    setBackgroundName(image.name);

    setCustomImage("");

    setMessage("");

    setError("");

  };

  /* =========================================
     COMPRESS UPLOADED IMAGE
  ========================================= */

  const handleImageUpload = (event) => {

    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    setMessage("");

    if (!file.type.startsWith("image/")) {

      setError("Please select an image file.");

      event.target.value = "";

      return;
    }

    if (
      ![
        "image/jpeg",
        "image/png",
        "image/webp"
      ].includes(file.type)
    ) {

      setError(
        "Please upload a JPG, PNG or WebP image."
      );

      event.target.value = "";

      return;
    }

    const reader = new FileReader();

    reader.onload = () => {

      const image = new Image();

      image.onload = () => {

        const canvas = document.createElement("canvas");

        const maxWidth = 1200;

        const scale = Math.min(
          1,
          maxWidth / image.width
        );

        canvas.width = Math.round(
          image.width * scale
        );

        canvas.height = Math.round(
          image.height * scale
        );

        const context = canvas.getContext("2d");

        if (!context) {

          setError(
            "Unable to process this image."
          );

          return;
        }

        context.drawImage(
          image,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const compressedImage = canvas.toDataURL(
          "image/jpeg",
          0.65
        );

        if (compressedImage.length > 700000) {

          setError(
            "This image is too large after compression. Please choose a smaller image."
          );

          return;
        }

        setCustomImage(compressedImage);

        setBackgroundImage("");

        setBackgroundName("My Uploaded Image");

        setMessage(
          "Image selected. Click Apply & Save Theme to save it."
        );

      };

      image.onerror = () => {

        setError(
          "Unable to process this image."
        );

      };

      image.src = reader.result;

    };

    reader.onerror = () => {

      setError(
        "Unable to read the selected image."
      );

    };

    reader.readAsDataURL(file);

    event.target.value = "";

  };

  /* =========================================
     SAVE PERSONAL THEME TO FIRESTORE
  ========================================= */

  const handleApplyTheme = async () => {

    if (!user?.uid) {

      setError(
        "Please log in to save your theme."
      );

      return;
    }

    try {

      setSaving(true);

      setError("");

      setMessage("");

      const themeRef = doc(
        db,
        "users",
        user.uid,
        "settings",
        "theme"
      );

      const themeData = {

        mode,

        backgroundImage,

        backgroundName,

        customImage,

        updatedAt: serverTimestamp()

      };

      await setDoc(
        themeRef,
        themeData,
        { merge: true }
      );

      if (onApply) {

        onApply(themeData);

      }

      setMessage(
        "Your theme has been saved successfully!"
      );

    } catch (err) {

      console.error(
        "Theme saving error:",
        err
      );

      setError(
        "Unable to save your theme. Please check your connection and try again."
      );

    } finally {

      setSaving(false);

    }

  };

  /* =========================================
     LIVE PREVIEW IMAGE
  ========================================= */

  const previewImage =
    customImage || backgroundImage;

  /* =========================================
     LOADING
  ========================================= */

  if (loading) {

    return (

      <div className="settings-loading">

        <h2>Loading your settings...</h2>

      </div>

    );

  }

  /* =========================================
     SETTINGS PAGE UI
  ========================================= */

  return (

    <div className="settings-page">

      {/* HEADER */}

      <header className="settings-header">

        <div>

          <p className="settings-eyebrow">
            STUDYMATE AI / PERSONALIZATION
          </p>

          <h1>Settings ⚙️</h1>

          <p>
            Personalize your learning space.
          </p>

        </div>

        <button
          type="button"
          className="settings-back-button"
          onClick={onBack}
        >
          ← Dashboard
        </button>

      </header>

      {/* =====================================
          THEME MODE
      ===================================== */}

      <section className="settings-section">

        <div className="settings-section-heading">

          <div>

            <h2>Choose Your Theme</h2>

            <p>
              Select the appearance you prefer.
            </p>

          </div>

        </div>

        <div className="theme-mode-grid">

          {/* LIGHT THEME */}

          <button
            type="button"
            className={`theme-mode-card ${
              mode === "light" ? "selected" : ""
            }`}
            onClick={() => selectMode("light")}
          >

            <div className="light-theme-preview">

              <span>☀️</span>

              <div />
              <div />
              <div />

            </div>

            <strong>Light Theme</strong>

            <small>
              Clean and bright
            </small>

          </button>

          {/* DARK THEME */}

          <button
            type="button"
            className={`theme-mode-card ${
              mode === "dark" ? "selected" : ""
            }`}
            onClick={() => selectMode("dark")}
          >

            <div className="dark-theme-preview">

              <span>🌙</span>

              <div />
              <div />
              <div />

            </div>

            <strong>Dark Theme</strong>

            <small>
              Easy on the eyes
            </small>

          </button>

        </div>

      </section>

      {/* =====================================
          BACKGROUND GALLERY
      ===================================== */}

      <section className="settings-section">

        <div className="settings-section-heading">

          <div>

            <h2>Background Gallery</h2>

            <p>
              Choose from our 10 ready-made backgrounds
              or select No Background.
            </p>

          </div>

        </div>

        <div className="theme-gallery">

          {/* NO BACKGROUND OPTION */}

          <button
            type="button"
            className={`theme-image-card ${
              !backgroundImage && !customImage
                ? "selected"
                : ""
            }`}
            onClick={selectNoBackground}
          >

            <div className="no-background-preview">

              <span>🚫</span>

              <strong>No Background</strong>

              <small>
                Use a plain theme
              </small>

            </div>

            <span className="theme-image-name">
              No Background
            </span>

            {!backgroundImage && !customImage && (

              <span className="theme-selected-check">
                ✓
              </span>

            )}

          </button>

          {/* TEN READY-MADE IMAGES */}

          {themeImages.map((image) => (

            <button
              type="button"
              key={image.id}
              className={`theme-image-card ${
                backgroundImage === image.url
                  ? "selected"
                  : ""
              }`}
              onClick={() => selectImage(image)}
            >

              <img
                src={image.url}
                alt={image.name}
                loading="lazy"
              />

              <span className="theme-image-name">
                {image.name}
              </span>

              {backgroundImage === image.url && (

                <span className="theme-selected-check">
                  ✓
                </span>

              )}

            </button>

          ))}

        </div>

      </section>

      {/* =====================================
          UPLOAD CUSTOM IMAGE
      ===================================== */}

      <section className="settings-section">

        <div className="settings-section-heading">

          <div>

            <h2>Upload Your Own Background</h2>

            <p>
              Choose an image from your computer.
            </p>

          </div>

        </div>

        <label className="theme-upload-area">

          <span className="theme-upload-icon">
            📤
          </span>

          <strong>
            Choose an Image
          </strong>

          <small>
            JPG, PNG or WebP · Compressed before saving
          </small>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageUpload}
          />

        </label>

        {customImage && (

          <div className="custom-image-preview">

            <img
              src={customImage}
              alt="Your uploaded background"
            />

            <span>
              ✓ Your uploaded image is selected
            </span>

          </div>

        )}

      </section>

      {/* =====================================
          LIVE THEME PREVIEW
      ===================================== */}

      <section className="settings-section">

        <div className="settings-section-heading">

          <div>

            <h2>Theme Preview</h2>

            <p>
              Preview your selected appearance.
            </p>

          </div>

        </div>

        <div
          className={`theme-live-preview ${
            mode === "dark"
              ? "preview-dark"
              : "preview-light"
          }`}
          style={
            previewImage
              ? {
                  backgroundImage: `linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0.28)), url("${previewImage}")`
                }
              : {}
          }
        >

          {/* PREVIEW SIDEBAR */}

          <div className="preview-sidebar">

            <strong>
              🎓 StudyMate AI
            </strong>

            <span>
              🏠 Dashboard
            </span>

            <span>
              📝 Notes Summary
            </span>

            <span>
              📅 Calendar & Exams
            </span>

          </div>

          {/* PREVIEW DASHBOARD */}

          <div className="preview-dashboard">

            <h3>
              Welcome back, Student! 👋
            </h3>

            <p>
              Your personal learning space
            </p>

            <div className="preview-stat-cards">

              <div>
                📚
                <strong>3</strong>
                <small>Study Plans</small>
              </div>

              <div>
                📅
                <strong>2</strong>
                <small>Upcoming Exams</small>
              </div>

              <div>
                ✅
                <strong>5</strong>
                <small>Completed</small>
              </div>

            </div>

          </div>

        </div>

        {!previewImage && (

          <p className="no-background-message">
            No background image selected. Your plain theme will be used.
          </p>

        )}

      </section>

      {/* =====================================
          SUCCESS AND ERROR MESSAGES
      ===================================== */}

      {error && (

        <p className="settings-error">
          {error}
        </p>

      )}

      {message && (

        <p className="settings-success">
          {message}
        </p>

      )}

      {/* =====================================
          SAVE BUTTON
      ===================================== */}

      <div className="settings-save-area">

        <button
          type="button"
          className="settings-save-button"
          onClick={handleApplyTheme}
          disabled={saving}
        >

          {saving
            ? "Saving..."
            : "✓ Apply & Save Theme"}

        </button>

      </div>

    </div>

  );

}

export default Settings;
