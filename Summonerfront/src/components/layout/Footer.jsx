import { Link } from "react-router-dom";
import logo from "../../assets/logo.svg";
import styles from "../../styles/Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <div className={styles.columns}>
          <div className={styles.brand}>
            <Link to="/" aria-label="SummonerStats home">
              <img src={logo} alt="SummonerStats" width="180" height="58" />
            </Link>
            <p>Your games. Your progress.</p>
          </div>
          <section aria-labelledby="footer-about">
            <h2 id="footer-about">About us</h2>
            <p>
              Made by <strong>peter pan#flyh1</strong> &amp; <strong>cuc#2808</strong>.
            </p>
            <p>
              We’re two students building our own League of Legends tracker. SummonerStats
              is our shared project to help players explore their matches, follow their
              progress and learn more about the game.
            </p>
          </section>
          <section aria-labelledby="footer-games">
            <h2 id="footer-games">Games we track</h2>
            <a
              className={styles.game}
              href="https://www.leagueoflegends.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              League of Legends <span aria-hidden="true">↗</span>
            </a>
            <p>Summoner profiles, match history and champion statistics.</p>
          </section>
        </div>
        <div className={styles.legal}>
          <p className={styles.copyright}>© 2012–2026 SummonerStats.</p>
          <p>
            SummonerStats is not endorsed by Riot Games and does not reflect the views or
            opinions of Riot Games or anyone officially involved in producing or managing
            League of Legends. League of Legends and Riot Games are trademarks or
            registered trademarks of Riot Games, Inc. League of Legends © Riot Games, Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
