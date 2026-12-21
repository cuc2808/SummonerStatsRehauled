import ChampionCard from "../components/champions/ChampionCard.jsx";
import { useState, useEffect } from "react";
import { getChampions } from "../api/championApi.js";

import styles from "../styles/Champion.module.css";

function Champions() {
  const [search, setSearch] = useState("");
  const [champions, setChampions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function fetchChampions() {
      try {
        const response = await getChampions(controller.signal);
        if (!response.ok) throw new Error("Could not fetch the champions.");
        const data = await response.json();
        if (!controller.signal.aborted) setChampions(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }
    fetchChampions();
    return () => controller.abort();
  }, []);

  const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const query = normalize(search);
  const visible =
    champions?.filter((champion) =>
      normalize(`${champion.name} ${champion.title}`).includes(query),
    ) || [];

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className="GoldText">CHAMPION CATALOG</p>
          <h1>Champions</h1>
        </div>
        <label className={styles.search}>
          Search champions
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or title..."
          />
        </label>
      </header>
      {champions && (
        <p className={styles.results} role="status">
          {visible.length} {visible.length === 1 ? "champion" : "champions"} found
        </p>
      )}
      {champions && !visible.length && <p>No champions match your search.</p>}
      <div className={styles.champContainer}>
        {!champions && !error && <p role="status">Loading champions...</p>}
        {error && <p role="alert">{error}</p>}
        {visible.map((champion) => (
          <ChampionCard key={champion.id} champion={champion} />
        ))}
      </div>
    </section>
  );
}

export default Champions;
