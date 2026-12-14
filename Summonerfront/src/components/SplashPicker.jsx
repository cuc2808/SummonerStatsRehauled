import { useContext, useEffect, useState } from "react";
import { getChampions } from "../services/ApiClient";
import { ProfileContext } from "./ProfileContext";
import styles from "../styles/Profile.module.css";

export default function SplashPicker() {
    const { profile, splash, splashLoading, splashError, saveSplash } = useContext(ProfileContext);

    return (
        <SplashPreferencePicker
            splash={splash}
            loading={splashLoading}
            error={splashError}
            savedSkinId={profile?.selectedSplashSkinId}
            saveSplash={saveSplash}
            description="Choose the background for Overview and Account Search."
        />
    );
}

export function SplashPreferencePicker({ splash, loading, error, savedSkinId, saveSplash, description }) {
    return (
        <section className={styles.splashSection} aria-labelledby="splash-heading">
            <h2 id="splash-heading">Splash Art</h2>
            <p className="MutedText">{description}</p>
            {loading ? (
                <p>Loading splash art...</p>
            ) : error ? (
                <p role="alert">{error}</p>
            ) : (
                <>
                    {!splash && savedSkinId && <p role="alert">Your saved splash art is no longer available. Choose another skin.</p>}
                    <SplashForm splash={splash} saveSplash={saveSplash} />
                </>
            )}
        </section>
    );
}

function SplashForm({ splash, saveSplash }) {
    const [champions, setChampions] = useState(null);
    const [catalogError, setCatalogError] = useState("");
    const [championId, setChampionId] = useState(splash?.championId || "");
    const [selectedSkinId, setSelectedSkinId] = useState(splash?.id || "");
    const [skinsResult, setSkinsResult] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        async function loadChampions() {
            try {
                const response = await getChampions(controller.signal);
                if (!response.ok) throw new Error(`Could not load champions (HTTP ${response.status}).`);
                const data = await response.json();
                if (!Array.isArray(data)) throw new Error("The champion catalog is invalid.");
                if (!controller.signal.aborted) setChampions(data);
            } catch (err) {
                if (!controller.signal.aborted) setCatalogError(err.message);
            }
        }
        loadChampions();
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!championId) return;
        const controller = new AbortController();
        async function loadSkins() {
            try {
                const response = await fetch(`http://localhost:7070/champion/${encodeURIComponent(championId)}/skins`, { signal: controller.signal });
                if (!response.ok) throw new Error(`Could not load skins (HTTP ${response.status}).`);
                const skins = await response.json();
                if (!Array.isArray(skins)) throw new Error("The skin catalog is invalid.");
                if (!controller.signal.aborted) setSkinsResult({ championId, skins });
            } catch (err) {
                if (!controller.signal.aborted) setSkinsResult({ championId, error: err.message });
            }
        }
        loadSkins();
        return () => controller.abort();
    }, [championId]);

    const currentResult = skinsResult?.championId === championId ? skinsResult : null;
    const selectedSkin = currentResult?.skins?.find((skin) => skin.id === selectedSkinId);

    async function handleSubmit(event) {
        event.preventDefault();
        if (!selectedSkin) {
            setError("Choose a splash art before saving.");
            return;
        }
        setSaving(true);
        setError("");
        setMessage("");
        try {
            await saveSplash(selectedSkin.id);
            setMessage("Splash art saved.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <form className={styles.splashForm} onSubmit={handleSubmit}>
            {splash && <p>Current splash art: {splash.name}</p>}
            {catalogError ? (
                <p role="alert">{catalogError}</p>
            ) : !champions ? (
                <p>Loading champions...</p>
            ) : champions.length === 0 ? (
                <p>No champions are available in the catalog.</p>
            ) : (
                <>
                    <label htmlFor="splash-champion">Champion</label>
                    <select id="splash-champion" value={championId} onChange={(event) => {
                        setChampionId(event.target.value);
                        setSelectedSkinId("");
                        setError("");
                        setMessage("");
                    }}>
                        <option value="">Choose a champion</option>
                        {champions.map((champion) => <option key={champion.id} value={champion.id}>{champion.name}</option>)}
                    </select>
                    {championId && !currentResult && <p>Loading skins...</p>}
                    {currentResult?.error && <p role="alert">{currentResult.error}</p>}
                    {currentResult?.skins && (
                        <>
                            <label htmlFor="splash-skin">Skin</label>
                            <select id="splash-skin" value={selectedSkinId} onChange={(event) => {
                                setSelectedSkinId(event.target.value);
                                setError("");
                                setMessage("");
                            }}>
                                <option value="">Choose a skin</option>
                                {currentResult.skins.map((skin) => <option key={skin.id} value={skin.id}>{skin.name}</option>)}
                            </select>
                            {currentResult.skins.length === 0 && <p>No skins are available for this champion.</p>}
                        </>
                    )}
                    {selectedSkin && (
                        <img
                            className={styles.splashPreview}
                            src={`https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${selectedSkin.championId}_${selectedSkin.num}.jpg`}
                            alt={`${selectedSkin.name} splash art`}
                        />
                    )}
                    <button className={styles.button} type="submit" disabled={saving || !selectedSkin}>
                        {saving ? "Saving..." : "Save splash art"}
                    </button>
                </>
            )}
            {error && <p role="alert">{error}</p>}
            {message && <p role="status">{message}</p>}
        </form>
    );
}
