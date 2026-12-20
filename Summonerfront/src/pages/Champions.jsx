import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getChampions } from "../services/ApiClient";
import { getChampionAbilities, abilityIconUrl, DATA_DRAGON_VERSION } from "../services/ChampionApi";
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

    const normalize = value => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    const query = normalize(search);
    const visible = champions?.filter(champion => normalize(`${champion.name} ${champion.title}`).includes(query)) || [];

    return (
        <section className={styles.page}>
            <header className={styles.heading}><div><p className="GoldText">CHAMPION CATALOG</p><h1>Champions</h1></div>
                <label className={styles.search}>Search champions
                    <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name or title..." />
                </label>
            </header>
            {champions && <p className={styles.results} role="status">{visible.length} {visible.length === 1 ? "champion" : "champions"} found</p>}
            {champions && !visible.length && <p>No champions match your search.</p>}
        <div className={styles.champContainer}>
            {!champions && !error && <p role="status">Loading champions...</p>}
            {error && <p role="alert">{error}</p>}
            {visible.map(champion => <ChampionCard key={champion.id} champion={champion} />)}
        </div></section>
    );
}

function ChampionCard({ champion }) {
    const [attempt, setAttempt] = useState(0);
    const [abilities, setAbilities] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!attempt) return;
        const controller = new AbortController();
        getChampionAbilities(champion.id, controller.signal)
            .then(data => {
                if (!controller.signal.aborted) setAbilities(data);
            })
            .catch(error => {
                if (!controller.signal.aborted) setError(error.message);
            });
        return () => controller.abort();
    }, [champion.id, attempt]);

    function requestAbilities() {
        setAttempt(current => current || 1);
    }

    return (
        <div className={styles.champCard}
             onMouseEnter={requestAbilities} onFocus={requestAbilities}>
            <Link className={styles.champLink} to={`/champions/${encodeURIComponent(champion.id)}`} aria-label={`View ${champion.name}`}>
            <img
                src={`https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/champion/${champion.id}.png`}
                alt={champion.name}
                className={styles.champIcon}
            />
            <div className={styles.champInfo}>
                <h3>{champion.name}</h3>
                <p>{champion.title}</p>
            </div>
            </Link>
            <div className={styles.abilityContainer}>
                {error ? (
                    <div className={styles.abilityStatus}>
                        <p role="alert">{error}</p>
                        <button type="button" onClick={() => {
                            setError("");
                            setAttempt(current => current + 1);
                        }}>Try again</button>
                    </div>
                ) : abilities ? abilities.map(ability => (
                    <div key={ability.slot} className={styles.ability}>
                        <img src={abilityIconUrl(ability)} alt={ability.name} title={ability.name} className={styles.abilityIcon} />
                        <span>{ability.slot === "PASSIVE" ? "P" : ability.slot}</span>
                    </div>
                )) : <p className={styles.abilityStatus} role="status">Loading abilities...</p>}
            </div>
        </div>
    );
}

export default Champions;
