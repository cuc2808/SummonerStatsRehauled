import AccountSearch from "./AccountSearch";
import exampleImage from "../assets/webExample.png";
import styles from "../styles/GuestOverview.module.css";
import { Link } from "react-router-dom";

function GuestOverview() {
  return (
    <div className="layer-front">
      <section className={styles.searchSection} aria-label="Account search">
        <AccountSearch />
      </section>
      <section className={styles.signupSection} aria-labelledby="signup-heading">
        <div>
          <h2 id="signup-heading">Sign up. Track your climb.</h2>
          <p>Follow your progress and see how you stack up against your friends.</p>
          <p>Get the full picture of your League performance.</p>
          <Link className={styles.registerButton} to="/register">
            Register here
          </Link>
        </div>
        <img className={styles.exampleImage} src={exampleImage} alt="Example of the app" />
      </section>
    </div>
  );
}

export default GuestOverview;
