import { useEffect, useId, useRef, useState } from "react";
import { createMatchLoader, getMatchPage, mergeMatchCards, savedMatchCards, matchMode, matchDate, matchDuration, getMatchTimeline, orderMatchCards } from "../services/MatchApi.js";
import { getMatchAssets } from "../services/MatchAssets.js";
import { formatStatistic as value } from "../services/StatisticsApi.js";
import ArchiveFilters from "./ArchiveFilters";
import MatchDetails from "./MatchDetails";
import MatchRole from "./MatchRole";
import MatchEquipment from "./MatchEquipment";
import styles from "../styles/MatchHistory.module.css";

function MatchCard({ match, puuid, open, onToggle, state, retry, timelineLoader }) {
    const id = useId();
    const [icons, setIcons] = useState({});
    const patch = state?.data?.patch || match.patch;
    useEffect(() => {
        let active = true;
        getMatchAssets(patch).then(assets => { if (active) setIcons({ patch, assets }); },
            () => { if (active) setIcons({ patch, assets: null }); });
        return () => { active = false; };
    }, [patch]);
    const assets = icons.patch === patch ? icons.assets : null;
    const full = state?.data;
    const p = full?.participants.find(player => player.puuid === puuid) || match.player;
    const metadata = full || match;
    const result = p.win === true ? "Victory" : p.win === false ? "Defeat" : "Result unavailable";
    return <li className={styles.card}>
        <button type="button" className={styles.header} aria-expanded={open} aria-controls={`${id}-details`} onClick={onToggle}>
            <span className={styles.identity}>
                {p.championId && assets?.version && <img className={styles.largeIcon} src={`https://ddragon.leagueoflegends.com/cdn/${assets.version}/img/champion/${encodeURIComponent(p.championId)}.png`} alt="" loading="lazy" />}
                <span><strong>{p.championName || "Champion unavailable"}</strong><span className={p.win === true ? styles.victory : styles.defeat}>{result}</span><small><MatchRole role={p.role} /></small><small>{matchMode(metadata)} · {matchDuration(metadata.gameDuration)}</small></span>
            </span>
            <span className={styles.kda}><strong>{value(p.kills, "", 0)} / {value(p.deaths, "", 0)} / {value(p.assists, "", 0)}</strong><small>{value(p.kda)} KDA · {value(p.cs, "", 0)} CS · {value(p.csPerMinute)} / min</small><small>{matchDate(metadata.gameCreation)}</small></span>
            <MatchEquipment player={p} assets={assets} compact />
            <span className={styles.chevron} aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
        {open && <div id={`${id}-details`}>
            {state?.data ? <MatchDetails match={state.data} puuid={puuid} assets={assets} timelineLoader={timelineLoader} />
                : state?.error ? <div className={styles.message} role="alert"><p>{state.error}</p><button type="button" onClick={retry}>Retry match details</button></div>
                    : <p className={styles.message} role="status">Loading match details...</p>}
        </div>}
    </li>;
}

export default function MatchHistory({ puuid, initialMatches, revision }) {
    const [filters, setFilters] = useState({});
    const [sort, setSort] = useState("newest");
    const filterKey = JSON.stringify({ ...filters, sort });
    const [timelineLoader] = useState(() => createMatchLoader(getMatchTimeline, 16));
    const [page, setPage] = useState({});
    const [openId, setOpenId] = useState(null);
    const [details, setDetails] = useState({});
    const [loader] = useState(createMatchLoader);
    const [retry, setRetry] = useState(0);
    const active = useRef(null);
    useEffect(() => {
        if (!puuid) return;
        const scope = { controller: new AbortController(), more: false };
        active.current = scope;
        getMatchPage(puuid, 0, scope.controller.signal, JSON.parse(filterKey)).then(
            result => { if (!scope.controller.signal.aborted) setPage({ puuid, filterKey, revision, attempt: retry, ...result }); },
            error => { if (!scope.controller.signal.aborted) setPage({ puuid, filterKey, revision, attempt: retry, error: error.message, matches: [] }); },
        );
        return () => { scope.controller.abort(); if (active.current === scope) active.current = null; };
    }, [puuid, revision, retry, filterKey]);
    useEffect(() => () => { loader.abortAll(); timelineLoader.abortAll(); }, [loader, timelineLoader]);

    function loadDetails(match) {
        setDetails(previous => ({ ...previous, [match.matchId]: { loading: true } }));
        loader.load(match).then(
            data => setDetails(previous => ({ ...previous, [match.matchId]: { data } })),
            error => { if (error.name !== "AbortError") setDetails(previous => ({ ...previous, [match.matchId]: { error: error.message } })); },
        );
    }
    function toggle(match) {
        if (openId === match.matchId) { setOpenId(null); return; }
        setOpenId(match.matchId);
        if (!details[match.matchId]?.data && !details[match.matchId]?.loading && !details[match.matchId]?.error) loadDetails(match);
    }
    async function more() {
        const scope = active.current;
        if (!scope || scope.more) return;
        scope.more = true;
        setPage(previous => ({ ...previous, loadingMore: true, moreError: "" }));
        try {
            const result = await getMatchPage(puuid, page.offset + page.limit, scope.controller.signal, JSON.parse(filterKey));
            if (!scope.controller.signal.aborted) setPage(previous => ({ puuid, filterKey, revision, attempt: retry, ...result, matches: mergeMatchCards(previous.matches, result.matches) }));
        } catch (error) {
            if (!scope.controller.signal.aborted) setPage(previous => ({ ...previous, loadingMore: false, moreError: error.message }));
        } finally { scope.more = false; }
    }
    const current = page.puuid === puuid && page.filterKey === filterKey && page.revision === revision && page.attempt === retry ? page : null;
    const previews = Object.values(filters).every(value => !value) && sort === "newest" ? savedMatchCards(initialMatches, puuid) : [];
    const matches = orderMatchCards(mergeMatchCards(previews, current?.matches || []), sort);
    if (!puuid) return <p>Match history is unavailable without an account identity.</p>;
    return <section className={styles.section} aria-label="Match history">
        <h2>Match history</h2>
        <ArchiveFilters player history onApply={values => { setFilters(values); setOpenId(null); }} />
        <label className={styles.metricSelect}>Sort matches<select value={sort} onChange={event => { setSort(event.target.value); setOpenId(null); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="duration">Longest first</option><option value="kills">Most kills</option></select></label>
        <p className="MutedText">Open a match for the scoreboard and performance. Older saved previews are completed when opened.</p>
        {!current && <p role="status">Loading archived match history...</p>}
        {current?.error && <div role="alert"><p>{current.error}</p><button type="button" onClick={() => setRetry(n => n + 1)}>Retry match history</button></div>}
        {matches.length ? <ul className={styles.list}>{matches.map(match => <MatchCard key={match.matchId} match={match} puuid={puuid}
            open={openId === match.matchId} onToggle={() => toggle(match)} state={details[match.matchId]} retry={() => loadDetails(match)} timelineLoader={timelineLoader} />)}</ul>
            : current && !current.error && <p className="MutedText">No matches found.</p>}
        {current?.moreError && <p role="alert">{current.moreError}</p>}
        {current?.hasMore && <button className={styles.loadMore} type="button" disabled={current.loadingMore} onClick={more}>{current.loadingMore ? "Loading matches..." : "Load more matches"}</button>}
    </section>;
}
