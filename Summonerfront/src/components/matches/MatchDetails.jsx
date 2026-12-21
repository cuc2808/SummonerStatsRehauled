import { useId, useState } from "react";
import MatchTimeline from "./MatchTimeline.jsx";
import MatchOverview from "./MatchOverview.jsx";
import MatchScoreboard from "./MatchScoreboard.jsx";
import MatchPerformance from "./MatchPerformance.jsx";
import styles from "../../styles/MatchHistory.module.css";

export default function MatchDetails({ match, puuid, assets, timelineLoader }) {
  const [tab, setTab] = useState(0);
  const id = useId();
  const arena = match.gameMode === "CHERRY";
  const tabs = arena
    ? ["Overview", "Scoreboard", "Performance"]
    : ["Overview", "Scoreboard", "Performance", "Timeline"];
  function keyboard(event, index) {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next != null) {
      event.preventDefault();
      setTab(next);
      event.currentTarget.parentElement.children[next].focus();
    }
  }
  return (
    <div className={styles.details}>
      {arena && <p className="MutedText">Timeline is not available for Arena matches.</p>}
      <div className={styles.tabs} role="tablist" aria-label="Match detail sections">
        {tabs.map((name, index) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel`}
            aria-selected={tab === index}
            tabIndex={tab === index ? 0 : -1}
            onClick={() => setTab(index)}
            onKeyDown={(event) => keyboard(event, index)}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${tab}`}
        tabIndex={0}
      >
        {tab === 0 ? (
          <MatchOverview match={match} />
        ) : tab === 1 ? (
          <MatchScoreboard match={match} puuid={puuid} assets={assets} />
        ) : tab === 2 ? (
          <MatchPerformance match={match} puuid={puuid} />
        ) : (
          <MatchTimeline
            match={match}
            puuid={puuid}
            assets={assets}
            loader={timelineLoader}
          />
        )}
      </div>
    </div>
  );
}
