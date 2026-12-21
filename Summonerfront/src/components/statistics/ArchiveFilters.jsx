import { useEffect, useState } from "react";
import { getChampions } from "../../api/championApi.js";
import { filterDates } from "../../utils/archiveFilters.js";
import styles from "../../styles/PlayerStatistics.module.css";

let catalog;
function championOptions() {
  if (!catalog)
    catalog = getChampions()
      .then(async (response) => {
        if (!response.ok) throw new Error("Champion options unavailable.");
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Invalid champion catalog.");
        return data;
      })
      .catch((error) => {
        catalog = null;
        throw error;
      });
  return catalog;
}

/** Submit rather than refetch on every keystroke. End date includes that whole UTC day. */
export default function ArchiveFilters({ onApply, player = false, history = false }) {
  const [draft, setDraft] = useState({});
  const [champions, setChampions] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!player) return;
    let active = true;
    championOptions().then(
      (data) => {
        if (active) setChampions(data);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [player]);
  const field = (key) => ({
    value: draft[key] || "",
    onChange: (event) =>
      setDraft((previous) => ({ ...previous, [key]: event.target.value })),
  });
  function apply(event) {
    event.preventDefault();
    try {
      const { fromDate, throughDate, ...values } = draft;
      onApply({ ...values, ...filterDates(fromDate, throughDate) });
      setError("");
    } catch (failure) {
      setError(failure.message);
    }
  }
  return (
    <details className={styles.advanced}>
      <summary>Filter archived matches</summary>
      <form className={styles.filters} onSubmit={apply}>
        {history && (
          <label>
            Queue
            <select {...field("queueId")}>
              <option value="">All queues</option>
              <option value="420">Ranked Solo/Duo</option>
              <option value="440">Ranked Flex</option>
              <option value="450">ARAM</option>
              <option value="710">Ranked 5s</option>
              <option value="400">Normal Draft</option>
            </select>
          </label>
        )}
        <label>
          Position
          <select {...field("role")}>
            <option value="">All positions</option>
            <option value="TOP">Top</option>
            <option value="JUNGLE">Jungle</option>
            <option value="MIDDLE">Middle</option>
            <option value="BOTTOM">Bottom</option>
            <option value="UTILITY">Support</option>
          </select>
        </label>
        <label>
          Patch
          <input
            {...field("patch")}
            placeholder="16.24"
            pattern="[0-9]{1,3}[.][0-9]{1,3}"
            maxLength={7}
          />
        </label>
        <label>
          Game mode
          <input
            {...field("gameMode")}
            placeholder="CLASSIC"
            pattern="[A-Za-z0-9_]{1,40}"
            maxLength={40}
          />
        </label>
        {player && (
          <label>
            Champion
            {champions.length ? (
              <select {...field("champion")}>
                <option value="">All champions</option>
                {[...champions]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((champion) => (
                    <option key={champion.id} value={champion.id}>
                      {champion.name}
                    </option>
                  ))}
              </select>
            ) : (
              <input
                {...field("champion")}
                placeholder="Catalog ID, e.g. Ahri"
                pattern="[A-Za-z0-9]{1,60}"
                maxLength={60}
              />
            )}
          </label>
        )}
        <label>
          From date (UTC)
          <input
            type="text"
            placeholder="YYYY-MM-DD"
            aria-label="From date (UTC), YYYY-MM-DD"
            pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}"
            maxLength={10}
            {...field("fromDate")}
          />
        </label>
        <label>
          Through date (UTC)
          <input
            type="text"
            placeholder="YYYY-MM-DD"
            aria-label="Through date (UTC), YYYY-MM-DD"
            pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}"
            maxLength={10}
            {...field("throughDate")}
          />
        </label>
        <button type="submit" className={styles.retry}>
          Apply filters
        </button>
        <button
          type="button"
          className={styles.retry}
          onClick={() => {
            setDraft({});
            setError("");
            onApply({});
          }}
        >
          Clear filters
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <p className={styles.note}>
        Only archived data is filtered. Historical rank is unavailable.
      </p>
    </details>
  );
}
