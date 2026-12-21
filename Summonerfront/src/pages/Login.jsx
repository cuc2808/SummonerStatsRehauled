import { useState } from "react";
import { login } from "../api/authApi.js";
import styles from "../styles/Login.module.css";
import Background from "../components/common/Background.jsx";

function Login() {
  const defaultBackground = "Akali_92";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const form = event.target;
    const username = form[0].value;
    const password = form[1].value;

    setBusy(true);
    try {
      const response = await login(username, password);
      if (!response.ok) throw new Error("Invalid username or password");
      window.location.href = "/";
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`layer-container ${styles.clipBackground}`}>
      <div className={`layer-back ${styles.background}`}>
        <Background
          imageName={defaultBackground}
          positionTop="11%"
          positionLeft="18%"
          height="90%"
          width="80%"
          opacity="0.90"
          gradientType="linear-gradient(to right, transparent, black 20%, black 80%, transparent), linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)"
        />
      </div>
      <div className="layer-front">
        <h1>Login</h1>
        <form className={styles.loginForm} onSubmit={handleSubmit}>
          <section className="background-section">
            <div className="login-page">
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
                  autoComplete="current-password"
                  aria-label="Password"
                  placeholder="Enter your password"
                />
                <button disabled={busy}>{busy ? "Logging in..." : "Login"}</button>
              </div>
              {error && <p className={styles.error}>{error}</p>}
              <a href="/register">Don't have an account? Register here.</a>
            </div>
          </section>
        </form>
      </div>
    </div>
  );
}

export default Login;
