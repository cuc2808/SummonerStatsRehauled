import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getChampionDetails, getChampionAbilities } from "../api/championApi.js";
import ChampionProfile from "../components/champions/ChampionProfile.jsx";
import styles from "../styles/ChampionDetail.module.css";

export default function ChampionDetail() {
  const { championId } = useParams();
  return <ChampionLoader key={championId} championId={championId} />;
}

function ChampionLoader({ championId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getChampionDetails(championId, controller.signal),
      getChampionAbilities(championId, controller.signal),
    ])
      .then(([champion, abilities]) => {
        if (!controller.signal.aborted) setData({ champion, abilities });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [championId, attempt]);

  if (error)
    return (
      <div className={styles.page}>
        <Link className={styles.backLink} to="/champions">
          ← All champions
        </Link>
        <h1>Champion unavailable</h1>
        <p role="alert">{error}</p>
        {error !== "Champion not found." && (
          <button
            className={styles.retry}
            type="button"
            onClick={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        )}
      </div>
    );
  if (!data)
    return (
      <div className={styles.page}>
        <p role="status">Loading champion...</p>
      </div>
    );
  return <ChampionProfile {...data} />;
}
