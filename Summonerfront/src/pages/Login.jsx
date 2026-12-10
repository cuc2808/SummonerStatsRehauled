import { useState } from "react";
import { LoginApi } from "../services/ApiClient";
import styles from "../styles/Login.module.css";
import Background from "../components/Background";

function Login() {
  const defaultBackground = "Akali_92";
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const username = form[0].value;
    const password = form[1].value;

    const response = await LoginApi(username, password);

    if (!response.ok) {
      setError("Invalid username or password");
      return;
    }

    window.location.href = "/";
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
                <input type="text" placeholder="Enter your username" />
              </div>
              <div className={styles.inputGroup}>
                <h3>Password</h3>
                <input type="password" placeholder="Enter your password" />
                <button>Login</button>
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
