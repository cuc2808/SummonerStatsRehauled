import { useState } from "react";
import { register } from "../api/authApi.js";
import styles from "../styles/Register.module.css";
import Background from "../components/common/Background.jsx";

function Register() {
  const defaultBackground = "Ahri_89";
  const backgroundProps = {
    imageName: defaultBackground,
    positionTop: "10%",
    positionLeft: "-5%",
    height: "90%",
    width: "80%",
    opacity: "0.90",
    gradientType:
      "linear-gradient(to right, transparent, black 20%, black 80%, transparent), linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
  };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const form = event.target;
    const username = form[0].value;
    const password = form[1].value;
    const confirmPassword = form[2].value;

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setBusy(true);
    try {
      const response = await register(username, password);

      if (!response.ok) {
        throw new Error("Failed to register");
      }

      if (response.status === 226) {
        throw new Error("Username already exists");
      }

      window.location.href = "/";
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`layer-container ${styles.clipBackground}`}>
      <div className={`layer-back ${styles.background}`}>
        <Background {...backgroundProps} />
        <div className={styles.mirroredBackground}>
          <Background {...backgroundProps} />
        </div>
      </div>
      <div className="layer-front">
        <div className={styles.registerPage}>
          <h1>Register</h1>
          <form className={styles.registerForm} onSubmit={handleSubmit}>
            <div className={styles.inputGroup}>
              <h3>Username</h3>
              <input
                type="text"
                required
                autoComplete="username"
                aria-label="Username"
                placeholder="Enter your username"
              />
            </div>
            <div className={styles.inputGroup}>
              <h3>Password</h3>
              <input
                type="password"
                required
                autoComplete="new-password"
                aria-label="Password"
                placeholder="Enter your password"
              />
              <input
                type="password"
                required
                autoComplete="new-password"
                aria-label="Confirm password"
                placeholder="Confirm your password"
              />
              <button disabled={busy}>{busy ? "Creating account..." : "Register"}</button>
            </div>
            {error && <p className={styles.error}>{error}</p>}
            <a href="/login">Already have an account? Login here.</a>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Register;
