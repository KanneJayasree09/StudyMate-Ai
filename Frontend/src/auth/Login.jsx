
import { useRef, useState, useEffect } from "react";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  updateProfile
} from "firebase/auth";

import { auth } from "../firebase";
import { saveUserProfile } from "../services/profileService";
import "./Login.css";

const googleProvider = new GoogleAuthProvider();

function Login() {
  const [mode, setMode] = useState("login");
  const [method, setMethod] = useState("email");

  // Authentication details
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");

  // Additional profile details
  const [university, setUniversity] = useState("");
  const [studyProgram, setStudyProgram] = useState("");
  const [about, setAbout] = useState("");

  const [confirmationResult, setConfirmationResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const recaptchaRef = useRef(null);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    };
  }, []);

  const clearMessages = () => {
    setMessage("");
    setError("");
  };

  // SAVE PROFILE INFORMATION
  const saveProfile = async (user) => {
    await saveUserProfile(user, {
      fullName: name || user.displayName || "",
      phoneNumber: phone || user.phoneNumber || "",
      university,
      studyProgram,
      about
    });
  };

  // EMAIL LOGIN AND REGISTRATION
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (mode === "register") {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(result.user, {
          displayName: name.trim()
        });

        await saveProfile(result.user);

        setMessage("Account created successfully!");
      } else {
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
      }
    } catch (err) {
      console.error("Authentication error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE LOGIN AND REGISTRATION
  const handleGoogleLogin = async () => {
    clearMessages();
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);

      if (mode === "register") {
        await saveUserProfile(result.user, {
          fullName: result.user.displayName || "",
          phoneNumber: result.user.phoneNumber || "",
          university,
          studyProgram,
          about
        });

        setMessage("Google account connected successfully!");
      }
    } catch (err) {
      console.error("Google authentication error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // PASSWORD RESET
  const handlePasswordReset = async () => {
    clearMessages();

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("Password reset email sent. Please check your inbox.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // SEND PHONE OTP
  const handleSendOtp = async () => {
    clearMessages();

    if (!/^\+[1-9]\d{7,14}$/.test(phone.trim())) {
      setError(
        "Enter a valid phone number with country code, e.g. +491234567890."
      );
      return;
    }

    if (mode === "register") {
      if (!name.trim() || !university.trim() || !studyProgram.trim()) {
        setError("Please complete your name, university and study program.");
        return;
      }
    }

    setLoading(true);

    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(
          auth,
          "recaptcha-container",
          {
            size: "normal"
          }
        );
      }

      await recaptchaRef.current.render();

      const result = await signInWithPhoneNumber(
        auth,
        phone.trim(),
        recaptchaRef.current
      );

      setConfirmationResult(result);
      setMessage("OTP sent successfully! Check your phone.");
    } catch (err) {
      console.error("Phone authentication error:", err);
      setError(err.message);

      if (recaptchaRef.current) {
        recaptchaRef.current.clear();
        recaptchaRef.current = null;
      }
    } finally {
      setLoading(false);
    }
  };

  // VERIFY PHONE OTP
  const handleVerifyOtp = async () => {
    clearMessages();

    if (!confirmationResult) {
      setError("Please request an OTP first.");
      return;
    }

    if (!otp.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setLoading(true);

    try {
      const result = await confirmationResult.confirm(otp.trim());

      if (mode === "register") {
        if (name.trim()) {
          await updateProfile(result.user, {
            displayName: name.trim()
          });
        }

        await saveProfile(result.user);

        setMessage("Phone account created successfully!");
      }
    } catch (err) {
      console.error("OTP verification error:", err);
      setError("Unable to verify OTP. Please check the code and try again.");
    } finally {
      setLoading(false);
    }
  };

  // CHANGE LOGIN METHOD
  const changeMethod = (newMethod) => {
    clearMessages();
    setMethod(newMethod);
    setConfirmationResult(null);
    setOtp("");

    if (recaptchaRef.current) {
      recaptchaRef.current.clear();
      recaptchaRef.current = null;
    }
  };

  // COMMON REGISTRATION FIELDS
  const registrationFields = mode === "register" && (
    <>
      <input
        type="text"
        placeholder="Full name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <input
        type="text"
        placeholder="University"
        value={university}
        onChange={(e) => setUniversity(e.target.value)}
        required
      />

      <input
        type="text"
        placeholder="Study Program"
        value={studyProgram}
        onChange={(e) => setStudyProgram(e.target.value)}
        required
      />

      <textarea
        placeholder="About Me (optional)"
        value={about}
        onChange={(e) => setAbout(e.target.value)}
        rows="3"
      />
    </>
  );

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-brand">
          <div className="login-logo">🎓</div>
          <h1>StudyMate AI</h1>
          <p>Your Personal AI Learning Assistant</p>
        </div>

        <h2>
          {mode === "register"
            ? "Create your account"
            : "Welcome back!"}
        </h2>

        <p className="login-subtitle">
          {mode === "register"
            ? "Join StudyMate AI and start learning smarter."
            : "Sign in to continue your learning journey."}
        </p>

        <div className="auth-tabs">
          <button
            type="button"
            className={method === "email" ? "active" : ""}
            onClick={() => changeMethod("email")}
          >
            Email
          </button>

          <button
            type="button"
            className={method === "phone" ? "active" : ""}
            onClick={() => changeMethod("phone")}
          >
            Phone
          </button>
        </div>

        {/* EMAIL AUTHENTICATION */}
        {method === "email" ? (
          <form onSubmit={handleEmailAuth}>

            {registrationFields}

            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password (minimum 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />

            {mode === "login" && (
              <button
                type="button"
                className="forgot-password"
                onClick={handlePasswordReset}
              >
                Forgot password?
              </button>
            )}

            <button
              type="submit"
              className="primary-auth-button"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : mode === "register"
                  ? "Create Account"
                  : "Login"}
            </button>

          </form>
        ) : (
          /* PHONE AUTHENTICATION */
          <div className="phone-auth">

            {registrationFields}

            <input
              type="tel"
              placeholder="Phone number (e.g. +491234567890)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={!!confirmationResult}
            />

            {!confirmationResult ? (
              <button
                type="button"
                className="primary-auth-button"
                onClick={handleSendOtp}
                disabled={loading}
              >
                {loading ? "Sending OTP..." : "Send OTP"}
              </button>
            ) : (
              <>
                <input
                  type="text"
                  placeholder="Enter verification code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />

                <button
                  type="button"
                  className="primary-auth-button"
                  onClick={handleVerifyOtp}
                  disabled={loading || !otp.trim()}
                >
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>
              </>
            )}

            <div id="recaptcha-container"></div>

          </div>
        )}

        {/* GOOGLE AUTHENTICATION */}
        {method === "email" && (
          <>
            <div className="auth-divider">
              <span>OR</span>
            </div>

            <button
              type="button"
              className="google-auth-button"
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              <span>G</span>
              Continue with Google
            </button>
          </>
        )}

        {/* SUCCESS AND ERROR MESSAGES */}
        {message && (
          <p className="auth-success">{message}</p>
        )}

        {error && (
          <p className="auth-error">{error}</p>
        )}

        {/* LOGIN AND REGISTER SWITCH */}
        <div className="auth-switch">
          {mode === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  clearMessages();
                }}
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  clearMessages();
                }}
              >
                Login
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

export default Login;
