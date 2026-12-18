function normalize(value) {
    return String(value ?? "").trim().toLowerCase().replace(/\s*#\s*/g, "#");
}

export function filterTrackedAccounts(accounts, query = "", region = "") {
    const term = normalize(query);
    const tokens = term.split(/\s+/).filter(Boolean);
    const selectedRegion = normalize(region);
    return accounts.map((account, position) => {
        const name = normalize(account.gameName);
        const tag = normalize(account.tagLine);
        const riotId = `${name}#${tag}`;
        const searchable = `${riotId} ${name} ${tag}`;
        const matches = (!selectedRegion || normalize(account.region) === selectedRegion)
            && tokens.every(token => searchable.includes(token));
        const score = [name, tag, riotId].includes(term) ? 0
            : [name, tag, riotId].some(value => value.startsWith(term)) ? 1 : 2;
        return { account, position, matches, score };
    }).filter(result => result.matches)
        .sort((a, b) => term ? a.score - b.score || a.position - b.position : a.position - b.position)
        .map(result => result.account);
}
