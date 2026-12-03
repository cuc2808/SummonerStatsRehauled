import { useState } from "react";
import { RegisterApi } from "../services/ApiClient";
import styles from '../styles/Register.module.css';

function Register() {
    const backgroundUrl = "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Ahri_89.jpg";
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        const form = event.target;
        const username = form[0].value;
        const password = form[1].value;
        const confirmPassword = form[2].value;

        if (password !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }

        try {
            const response = await RegisterApi(username, password);

            if (!response.ok) {
                throw new Error("Failed to register");
            }

            if (response.status === 226) {
                throw new Error("Username already exists");
            }

            window.location.href = "/login";
        } catch (error) {
            setError(error.message);
        }
    }

    return (
        <section className="background-section" style={{ backgroundImage: `url(${backgroundUrl})` }}>
            <div className="register-page">
        
                <h1>Register</h1>
                <form className="register-form" onSubmit={handleSubmit}>
                    <h3>Username</h3>
                    <input type="text" placeholder="Enter your username" />
                    <h3>Password</h3>
                    <input type="password" placeholder="Enter your password" />
                    <input type="password" placeholder="Confirm your password" />
                    <button>Register</button>
                    <br/>
                    <error>{error}</error>
                    <br />
                    <a href="/login">Already have an account? Login here.</a>
                    <br />
                    <p>This is the Register page.</p>
                </form>
            </div>
        </section>
    );
}

export default Register;