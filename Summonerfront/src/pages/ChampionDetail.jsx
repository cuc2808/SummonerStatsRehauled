import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getChampionDetails, getChampionAbilities, abilityIconUrl } from "../services/ChampionApi";
import { championText, rankValues, championStats, skinName, championArt } from "../services/championDetails";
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
        ]).then(([champion, abilities]) => {
            if (!controller.signal.aborted) setData({ champion, abilities });
        }).catch(error => {
            if (!controller.signal.aborted) setError(error.message);
        });
        return () => controller.abort();
    }, [championId, attempt]);

    if (error) return (
        <div className={styles.page}>
            <Link className={styles.backLink} to="/champions">← All champions</Link>
            <h1>Champion unavailable</h1>
            <p role="alert">{error}</p>
            {error !== "Champion not found." && <button className={styles.retry} type="button" onClick={() => {
                setError("");
                setAttempt(value => value + 1);
            }}>Try again</button>}
        </div>
    );
    if (!data) return <div className={styles.page}><p role="status">Loading champion...</p></div>;
    return <ChampionProfile {...data} />;
}

export function ChampionProfile({ champion, abilities }) {
    const [selectedAbility, setSelectedAbility] = useState("PASSIVE");
    const [selectedSkin, setSelectedSkin] = useState(0);
    const skins = Array.isArray(champion.skins) ? champion.skins : [];
    const currentSkin = skins.find(skin => skin.num === selectedSkin) ?? skins[0];
    const currentAbility = abilities.find(ability => ability.slot === selectedAbility) ?? abilities[0];
    const stats = championStats(champion.stats);

    return (
        <div className={styles.page}>
            <Link className={styles.backLink} to="/champions">← All champions</Link>
            <header className={styles.hero}>
                <img className={styles.heroImage} src={championArt(champion.id)} alt="" aria-hidden="true" fetchPriority="high" />
                <div className={styles.heroCopy}>
                    <p className={styles.eyebrow}>CHAMPION PROFILE</p>
                    <h1>{champion.name}</h1>
                    <p className={styles.subtitle}>{champion.title}</p>
                    <div className={styles.badges}>
                        {champion.tags?.map(tag => <span key={tag}>{tag}</span>)}
                        {champion.partype && <span>{champion.partype}</span>}
                    </div>
                </div>
            </header>

            <nav className={styles.sectionNav} aria-label="Champion sections">
                <a href="#overview">Overview</a><a href="#abilities">Abilities</a>
                <a href="#stats">Stats</a><a href="#lore">Lore & tips</a><a href="#skins">Skins</a>
            </nav>

            <section className={`${styles.section} ${styles.overview}`} id="overview" aria-labelledby="overview-heading">
                <div>
                    <p className={styles.eyebrow}>GET TO KNOW {champion.name.toUpperCase()}</p>
                    <h2 id="overview-heading">{champion.name}, {champion.title}</h2>
                    <p className={styles.prose}>{championText(champion.blurb) || championText(champion.lore)}</p>
                </div>
                <dl className={styles.ratings}>
                    {[["attack", "Attack"], ["defense", "Defense"], ["magic", "Magic"], ["difficulty", "Difficulty"]]
                        .filter(([key]) => Number.isFinite(champion.info?.[key]))
                        .map(([key, label]) => (
                            <div key={key}>
                                <dt>{label}</dt><dd>{champion.info[key]} / 10</dd>
                                <span className={styles.ratingTrack} aria-hidden="true"><span style={{ width: `${Math.min(10, Math.max(0, champion.info[key])) * 10}%` }} /></span>
                            </div>
                        ))}
                </dl>
            </section>

            <section className={styles.section} id="abilities" aria-labelledby="abilities-heading">
                <p className={styles.eyebrow}>THE KIT</p>
                <h2 id="abilities-heading">Abilities</h2>
                <div className={styles.abilityPicker} aria-label="Choose an ability">
                    {abilities.map(ability => (
                        <button key={ability.slot} type="button" aria-pressed={currentAbility?.slot === ability.slot}
                                aria-label={`${ability.slot === "PASSIVE" ? "Passive" : ability.slot}: ${ability.name}`}
                                onClick={() => setSelectedAbility(ability.slot)}>
                            <img src={abilityIconUrl(ability)} alt="" />
                            <span>{ability.slot === "PASSIVE" ? "P" : ability.slot}</span>
                        </button>
                    ))}
                </div>
                {currentAbility && <AbilityDetails ability={currentAbility} resource={champion.partype} />}
            </section>

            <section className={styles.section} id="stats" aria-labelledby="stats-heading">
                <p className={styles.eyebrow}>BY THE NUMBERS</p>
                <h2 id="stats-heading">Base stats</h2>
                <dl className={styles.statsGrid}>
                    {stats.map(stat => (
                        <div key={stat.key}>
                            <dt>{stat.label}{stat.key === "mp" && champion.partype ? ` · ${champion.partype}` : ""}</dt>
                            <dd>{stat.value.toLocaleString("en-US", { maximumFractionDigits: 3 })}</dd>
                            {stat.growth !== null && <span className={styles.growth}>{stat.growth >= 0 ? "+" : ""}{stat.growth}{stat.growthUnit} per level</span>}
                        </div>
                    ))}
                </dl>
                {!stats.length && <p className={styles.muted}>Stats are unavailable for this champion.</p>}
            </section>

            <section className={styles.section} id="lore" aria-labelledby="lore-heading">
                <p className={styles.eyebrow}>BEHIND THE CHAMPION</p>
                <h2 id="lore-heading">Lore</h2>
                <p className={styles.prose}>{championText(champion.lore) || "No lore available."}</p>
                <div className={styles.tipsGrid}>
                    {[[champion.allytips, `Playing as ${champion.name}`], [champion.enemytips, `Playing against ${champion.name}`]]
                        .filter(([tips]) => Array.isArray(tips) && tips.length)
                        .map(([tips, heading]) => (
                            <div className={styles.tipCard} key={heading}>
                                <h3>{heading}</h3>
                                <ul>{tips.map((tip, index) => <li key={index}>{championText(tip)}</li>)}</ul>
                            </div>
                        ))}
                </div>
            </section>

            <section className={styles.section} id="skins" aria-labelledby="skins-heading">
                <p className={styles.eyebrow}>A DIFFERENT LOOK</p>
                <h2 id="skins-heading">Skins <span className={styles.count}>{skins.length}</span></h2>
                {currentSkin ? <>
                    <figure className={styles.skinPreview}>
                        <img src={championArt(champion.id, currentSkin.num)} alt={`${skinName(currentSkin, champion.name)} splash art`} loading="lazy" />
                        <figcaption>{skinName(currentSkin, champion.name)}</figcaption>
                    </figure>
                    <div className={styles.skinGrid} aria-label="Choose a skin">
                        {skins.map(skin => (
                            <button key={skin.id} type="button" aria-pressed={currentSkin.id === skin.id}
                                    onClick={() => setSelectedSkin(skin.num)}>
                                <img src={championArt(champion.id, skin.num, "loading")} alt="" loading="lazy" />
                                <span>{skinName(skin, champion.name)}</span>
                            </button>
                        ))}
                    </div>
                </> : <p className={styles.muted}>No skins available.</p>}
            </section>
        </div>
    );
}

export function AbilityDetails({ ability, resource }) {
    const values = [
        ["Cooldown", rankValues(ability.cooldown, " s")],
        ["Cost", rankValues(ability.cost, resource ? ` ${resource}` : "")],
        ["Range", rankValues(ability.range)],
    ].filter(([, value]) => value !== null);
    return (
        <div className={styles.abilityDetails} aria-live="polite">
            <p className={styles.eyebrow}>{ability.slot === "PASSIVE" ? "PASSIVE" : `${ability.slot} ABILITY`}</p>
            <h3>{ability.name}</h3>
            <p className={styles.prose}>{championText(ability.description)}</p>
            {!!values.length && <dl className={styles.abilityValues}>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
            {Number.isInteger(ability.maxRank) && <p className={styles.muted}>{ability.maxRank} ability ranks</p>}
        </div>
    );
}
