import AccountSearch from "./AccountSearch";
import exampleImage from "../assets/webExample.png";
import styles from "../styles/GuestOverview.module.css";
import { Link } from "react-router-dom";

function GuestOverview() {
  return (
    <div className="layer-front">
      <div className={styles.content}>
        <div className="overview-page">
          <AccountSearch />
          <h1>Sign up. Track your climb.</h1>
          <p>Follow your progress and see how you stack up against your friends.</p>
          <p>Get the full picture of your League performance.</p>
        </div>
      </div>
      <Link className={styles.registerButton} to="/register">
        Register here
      </Link>
      <img className={styles.exampleImage} src={exampleImage} alt="Example of the app" />
    </div>
  );
}

export default GuestOverview;
