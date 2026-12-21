import { useState, useEffect } from "react";
import MatchTimelineView from "./MatchTimelineView.jsx";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchTimeline({ match, puuid, assets, loader }) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loader.load(match).then(
      (data) => {
        if (active) setState({ id: match.matchId, attempt, data });
      },
      (error) => {
        if (active) setState({ id: match.matchId, attempt, error: error.message });
      },
    );
    return () => {
      active = false;
    };
  }, [loader, match, attempt]);
  const current = state.id === match.matchId && state.attempt === attempt ? state : null;
  return !current ? (
    <p role="status">Loading match timeline...</p>
  ) : current.error ? (
    <div role="alert">
      <p>{current.error}</p>
      <p className="MutedText">
        Older matches may no longer have a timeline available from Riot.
      </p>
      <button
        type="button"
        className={styles.loadMore}
        onClick={() => setAttempt((n) => n + 1)}
      >
        Retry timeline
      </button>
    </div>
  ) : (
    <MatchTimelineView data={current.data} puuid={puuid} assets={assets} />
  );
}
