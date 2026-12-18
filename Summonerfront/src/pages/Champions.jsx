import { useState, useEffect } from "react";
import { getChampions } from "../services/ApiClient";
import styles from "../styles/Champion.module.css";

function Champions() {

    const [champions, setChampions] = useState(null);
    const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setChampions(null);
    setError("");
    async function fetchChampions() {
        
        try {
            const response = await getChampions(controller.signal);

            if (response.status === 404) {
                throw new Error("Champions not found.");
            }
            if (!response.ok) {
                throw new Error("Could not fetch the champions.");
            }
            const data = await response.json();
            if (!controller.signal.aborted) {
                setChampions(data);
            }
        } catch (error) {
            if (error.name !== "AbortError") {
                setError(error.message);
            }
        }
    }

    fetchChampions();
    return () => controller.abort();
    }, []);

        return (
    <div className={styles.champContainer}>
        {error && <p>{error}</p>}

        {champions?.map(champion => (
            <div key={champion.id} className={styles.champCard}>

                <img
                    src={`https://ddragon.leagueoflegends.com/cdn/14.24.1/img/champion/${champion.id}.png`}
                    alt={champion.name}
                    className={styles.champIcon}
                />

                <div className={styles.champInfo}>
                    <h3>{champion.name}</h3>
                    <p>{champion.title}</p>
                </div>

                <div className={styles.abilityContainer}>

                    {champion.abilities?.map(ability => (
                        <div
                            key={ability.key}
                            className={styles.ability}
                        >
                            <img
                                src={`https://ddragon.leagueoflegends.com/cdn/14.24.1/img/${ability.key === "P" ? "passive" : "spell"}/${ability.icon}`}
                                alt={ability.name}
                                title={ability.name}
                                className={styles.abilityIcon}
                            />

                            <span>{ability.key}</span>
                        </div>
                    ))}

                </div>

            </div>
        ))}
    </div>
);
}

export default Champions;