import { useState } from "react";
import { LoginApi } from "../services/ApiClient";
import styles from '../styles/Login.module.css';

function Login() {

    const backgroundUrl ="https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Sett_0.jpg";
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
    <form className="login-form" onSubmit={handleSubmit}>
      <section
        className="background-section"
        style={{ backgroundImage: `url(${backgroundUrl})` }}>
        <div className="login-page">
          <h1>Login</h1>
          <h3>Username</h3>
          <input type="text" placeholder="Enter your username" />
          <h3>Password</h3>
          <input type="password" placeholder="Enter your password" />
          <button>Login</button>
          <br />
          <error>{error}</error>
          <br />
          <a href="/register">Don't have an account? Register here.</a>
          <br />
          <p>This is the Login page.</p>
        </div>
      </section>
    </form>
  );
}

export default Login;
