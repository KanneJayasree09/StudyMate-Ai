
import LearningProgress from "./LearningProgress";
import { useEffect, useRef, useState } from "react";
import { updateProfile } from "firebase/auth";

import { auth } from "../firebase";
import {
  getUserProfile,
  saveUserProfile
} from "../services/profileService";

import "./Profile.css";

// Compress uploaded images before saving them in Firestore
const compressImage = (file) => {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement("canvas");
      const maxSize = 500;

      let width = image.width;
      let height = image.height;

      if (width > height && width > maxSize) {
        height = Math.round((height * maxSize) / width);
        width = maxSize;
      } else if (height > maxSize) {
        width = Math.round((width * maxSize) / height);
        height = maxSize;
      }

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, width, height);

      let quality = 0.7;
      let imageData = canvas.toDataURL("image/jpeg", quality);

      while (imageData.length > 450000 && quality > 0.3) {
        quality -= 0.1;
        imageData = canvas.toDataURL("image/jpeg", quality);
      }

      if (imageData.length > 450000) {
        reject(
          new Error("This photo is too large. Please choose another photo.")
        );
        return;
      }

      resolve(imageData);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to process this image."));
    };

    image.src = objectUrl;
  });
};

function Profile({ onBack, user }) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewImage, setPreviewImage] = useState("");

  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    fullName: user?.displayName || "",
    phoneNumber: user?.phoneNumber || "",
    university: "",
    studyProgram: "",
    about: "",
    avatar: "",
    photoData: "",
    photoURL: ""
  });

  // Available avatars
  const avatars = [
    "boy1.png",
    "boy2.png",
    "boy3.png",
    "boy4.png",
    "boy5.png",
    "girl1.png",
    "girl2.png",
    "girl3.png",
    "girl4.png",
    "girl5.png"
  ];

  // Login method
  const loginMethod =
    user?.providerData
      ?.map((provider) => {
        if (provider.providerId === "google.com") return "Google";
        if (provider.providerId === "password") return "Email and Password";
        if (provider.providerId === "phone") return "Phone";
        return provider.providerId;
      })
      .join(", ") || "Not available";

  const email = user?.email || "Not provided";

  // Current profile image
  const profileImage =
    previewImage ||
    profile.photoData ||
    (profile.avatar ? `/avatars/${profile.avatar}` : "") ||
    profile.photoURL ||
    "";

  // Load saved profile
  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        if (!user?.uid) {
          throw new Error("Please log in again.");
        }

        const savedProfile = await getUserProfile(user.uid);

        if (isMounted && savedProfile) {
          setProfile({
            fullName: savedProfile.fullName || user.displayName || "",
            phoneNumber: savedProfile.phoneNumber || user.phoneNumber || "",
            university: savedProfile.university || "",
            studyProgram: savedProfile.studyProgram || "",
            about: savedProfile.about || "",
            avatar: savedProfile.avatar || "",
            photoData: savedProfile.photoData || "",
            photoURL: savedProfile.photoURL || user.photoURL || ""
          });
        }
      } catch (err) {
        console.error("Profile loading error:", err);

        if (isMounted) {
          setError("Unable to load your profile information.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // Open photo picker
  const openPhotoPicker = () => {
    fileInputRef.current?.click();
  };

  // Open image preview
  const openImagePreview = () => {
    if (profileImage) {
      setShowImagePreview(true);
    }
  };

  // Handle uploaded photo
  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Please select an image smaller than 10 MB.");
      e.target.value = "";
      return;
    }

    setError("");
    setMessage("");

    try {
      const compressedImage = await compressImage(file);

      setPreviewImage(compressedImage);

      setProfile((previous) => ({
        ...previous,
        avatar: "",
        photoData: compressedImage,
        photoURL: ""
      }));
    } catch (err) {
      setError(err.message || "Unable to process your photo.");
    }

    e.target.value = "";
  };

  // Select cartoon avatar
  const handleAvatarSelect = (avatar) => {
    setPreviewImage("");

    setProfile((previous) => ({
      ...previous,
      avatar,
      photoData: "",
      photoURL: ""
    }));

    setError("");
    setMessage("");
  };

  // Save profile
  const handleSave = async () => {
    setMessage("");
    setError("");

    if (!profile.fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    setSaving(true);

    try {
      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("Please log in again.");
      }

      await updateProfile(currentUser, {
        displayName: profile.fullName.trim()
      });

      await saveUserProfile(currentUser, {
        fullName: profile.fullName.trim(),
        phoneNumber: profile.phoneNumber.trim(),
        university: profile.university.trim(),
        studyProgram: profile.studyProgram.trim(),
        about: profile.about.trim(),
        avatar: profile.avatar,
        photoData: profile.photoData,
        photoURL: profile.photoURL
      });

      setProfile((previous) => ({
        ...previous,
        fullName: profile.fullName.trim()
      }));

      setPreviewImage("");
      setIsEditing(false);
      setMessage("Profile updated successfully!");
    } catch (err) {
      console.error("Profile saving error:", err);
      setError(
        err.message || "Unable to save your profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // Cancel editing
  const handleCancel = async () => {
    setMessage("");
    setError("");

    try {
      if (!user?.uid) {
        throw new Error("Please log in again.");
      }

      const savedProfile = await getUserProfile(user.uid);

      setProfile({
        fullName: savedProfile?.fullName || user.displayName || "",
        phoneNumber: savedProfile?.phoneNumber || user.phoneNumber || "",
        university: savedProfile?.university || "",
        studyProgram: savedProfile?.studyProgram || "",
        about: savedProfile?.about || "",
        avatar: savedProfile?.avatar || "",
        photoData: savedProfile?.photoData || "",
        photoURL: savedProfile?.photoURL || user.photoURL || ""
      });

      setPreviewImage("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      console.error("Profile reload error:", err);
      setError("Unable to reload your saved profile.");
    }

    setIsEditing(false);
  };

  // Close image preview
  const closeImagePreview = () => {
    setShowImagePreview(false);
  };

  // Loading
  if (loading) {
    return (
      <div className="profile-page">
        <p>Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="profile-page">

      {/* PROFILE HEADER */}
      <div className="profile-header">
        <button className="back-button" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <h1>My Profile</h1>

        <p>
          Manage your personal information and learning profile.
        </p>
      </div>

      {/* PROFILE CARD */}
      <div className="profile-card">
        <div
          className={`profile-avatar ${
            isEditing ? "profile-avatar-editable" : ""
          }`}
          onClick={isEditing ? openPhotoPicker : openImagePreview}
          title={
            isEditing
              ? "Click to upload a photo"
              : "Click to view your profile picture"
          }
          style={{
            cursor: profileImage ? "pointer" : "default"
          }}
        >
          {profileImage ? (
            <img
              src={profileImage}
              alt="Profile"
              className="profile-photo"
            />
          ) : (
            (profile.fullName || email || "S")
              .charAt(0)
              .toUpperCase()
          )}

          {isEditing && (
            <span className="profile-camera-icon">📷</span>
          )}
        </div>

        <h2>{profile.fullName || "Student"}</h2>

        <p>{email}</p>

        <span className="profile-status">
          🎓 StudyMate AI Student
        </span>

        {isEditing && (
          <p className="profile-photo-hint">
            Click your profile picture to upload a photo
          </p>
        )}

        {!isEditing && profileImage && (
          <p className="profile-photo-hint">
            Click your profile picture to view it
          </p>
        )}
      </div>

      {/* FULL-SIZE IMAGE PREVIEW */}
      {showImagePreview && profileImage && (
        <div
          className="profile-image-modal"
          onClick={closeImagePreview}
          role="presentation"
        >
          <div
            className="profile-image-modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Profile picture preview"
          >
            <button
              type="button"
              className="profile-image-close"
              onClick={closeImagePreview}
              aria-label="Close image preview"
            >
              ×
            </button>

            <img
              src={profileImage}
              alt="Full-size profile"
              className="profile-image-full"
            />

            <p>Profile Picture Preview</p>
          </div>
        </div>
      )}

      {/* PERSONAL INFORMATION */}
      <div className="profile-details">
        <div className="profile-section-heading">
          <h2>Personal Information</h2>

          {!isEditing && (
            <button
              className="edit-button"
              onClick={() => {
                setMessage("");
                setError("");
                setIsEditing(true);
              }}
            >
              ✏️ Edit Profile
            </button>
          )}
        </div>

        {/* HIDDEN PHOTO INPUT */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden-photo-input"
          onChange={handlePhotoChange}
        />

        {/* PHOTO OPTIONS */}
        {isEditing && (
          <div className="profile-picture-section">
            <h3>Profile Picture</h3>

            <p>
              Upload your own photo or choose a StudyMate AI avatar.
            </p>

            <div className="photo-action-buttons">
              <button
                type="button"
                className="upload-photo-button"
                onClick={openPhotoPicker}
              >
                📷 Upload Photo
              </button>
            </div>

            <div className="avatar-selection-section">
              <h3>Or Choose Your Avatar</h3>

              <div className="avatar-grid">
                {avatars.map((avatar) => (
                  <button
                    type="button"
                    key={avatar}
                    className={`avatar-option ${
                      profile.avatar === avatar ? "selected" : ""
                    }`}
                    onClick={() => handleAvatarSelect(avatar)}
                    aria-label={`Select ${avatar}`}
                    aria-pressed={profile.avatar === avatar}
                  >
                    <img
                      src={`/avatars/${avatar}`}
                      alt={avatar.replace(".png", "")}
                    />

                    {profile.avatar === avatar && (
                      <span className="avatar-check">✓</span>
                    )}
                  </button>
                ))}
              </div>

              <p className="avatar-hint">
                Select any avatar to use it as your profile picture.
              </p>
            </div>
          </div>
        )}

        {/* PROFILE FORM */}
        <div className="profile-form-grid">
          <div className="profile-field">
            <label>Full Name</label>

            <input
              type="text"
              name="fullName"
              value={profile.fullName}
              onChange={handleChange}
              disabled={!isEditing}
              placeholder="Enter your full name"
            />
          </div>

          <div className="profile-field">
            <label>Email Address</label>

            <input
              type="email"
              value={email}
              disabled
            />
          </div>

          <div className="profile-field">
            <label>Phone Number</label>

            <input
              type="tel"
              name="phoneNumber"
              value={profile.phoneNumber}
              onChange={handleChange}
              disabled={!isEditing}
              placeholder="Enter your phone number"
            />
          </div>

          <div className="profile-field">
            <label>Login Method</label>

            <input
              type="text"
              value={loginMethod}
              disabled
            />
          </div>

          <div className="profile-field">
            <label>University</label>

            <input
              type="text"
              name="university"
              value={profile.university}
              onChange={handleChange}
              disabled={!isEditing}
              placeholder="Enter your university"
            />
          </div>

          <div className="profile-field">
            <label>Study Program</label>

            <input
              type="text"
              name="studyProgram"
              value={profile.studyProgram}
              onChange={handleChange}
              disabled={!isEditing}
              placeholder="Enter your study program"
            />
          </div>
        </div>

        {/* ABOUT ME */}
        <div className="profile-field">
          <label>About Me</label>

          <textarea
            name="about"
            value={profile.about}
            onChange={handleChange}
            disabled={!isEditing}
            placeholder="Tell us something about yourself..."
            rows="4"
          />
        </div>

        {/* ACTION BUTTONS */}
        {isEditing && (
          <div className="profile-actions">
            <button
              className="cancel-button"
              onClick={handleCancel}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              className="save-button"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}

        {message && (
          <p className="auth-success">{message}</p>
        )}

        {error && (
          <p className="auth-error">{error}</p>
        )}
      </div>

      {/* MY LEARNING OVERVIEW */}
      <LearningProgress user={user} variant="profile" />

    </div>
  );
}

export default Profile;
