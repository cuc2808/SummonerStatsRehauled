import AccountSearch from "./AccountSearch.jsx";
import exampleImage from "../assets/webExample.png";
import styles from "../styles/GuestOverview.module.css";
import { Link } from "react-router-dom";

function GuestOverview() {
  return (
    <div className="layer-front">
      <section className={styles.searchSection} aria-label="Account search">
        <AccountSearch compact />
        <div className={styles.signupPrompt}>
          <p>Save your main. Follow your friends.</p>
          <div className={styles.actions}>
            <Link className={styles.registerButton} to="/register">
              Create account
            </Link>
            <Link className={styles.loginLink} to="/login">
              Log in
            </Link>
          </div>
        </div>
        <a className={styles.previewLink} href="#dashboard-preview">
          Preview your dashboard <span aria-hidden="true">↓</span>
        </a>
      </section>
      <section
        className={styles.signupSection}
        id="dashboard-preview"
        aria-labelledby="signup-heading"
      >
        <div>
          <p className="GoldText">YOUR PERSONAL OVERVIEW</p>
          <h2 id="signup-heading">
            Your accounts.
            <br />
            One dashboard.
          </h2>
          <p>Your main account, tracked players and custom backgrounds in one place.</p>
          <Link className={styles.registerButton} to="/register">
            Create account
          </Link>
        </div>
        <img
          className={styles.exampleImage}
          src={exampleImage}
          alt="Preview of a SummonerStats dashboard"
          loading="lazy"
        />
      </section>
    </div>
  );
}

export default GuestOverview;
