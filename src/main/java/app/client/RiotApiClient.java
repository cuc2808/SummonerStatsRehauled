package app.client;

import io.javalin.http.HttpStatus;
import app.dtos.accountdtos.AccountEntriesDTO;
import app.dtos.accountdtos.AccountIdentityDTO;
import app.dtos.accountdtos.AccountStateDTO;
import app.dtos.championdtos.ChampionDTO;
import app.dtos.matchdtos.MatchDTO;
import app.utils.Utils;
import com.fasterxml.jackson.databind.JsonNode;
import app.exceptions.RiotApiException;
import app.daos.MatchRecordDAO;
import app.service.MatchService;

import java.util.ArrayList;
import java.util.List;

public class RiotApiClient {
    // APIKEY
    private static String apiKey = Utils.getPropertyValue("API_KEY", "config.properties");

    // Shared reader also shares rate-limit cooldowns across requests.
    private static APIReader apiReader = new APIReader();
    private static final MatchService matches = new MatchService(
            new MatchRecordDAO(), RiotApiClient::downloadMatch);

    // API URLs - Named after operation:
    private static final String URLGetAccountIdentityFromPUUID = "https://REGION.api.riotgames.com/riot/account/v1/accounts/by-puuid/PUUID?api_key=" + apiKey;
    private static final String URLGetRiotAccountFromGameNameTaglineAndRegion = "https://REGION.api.riotgames.com/riot/account/v1/accounts/by-riot-id/GAMENAME/TAGLINE?api_key=" + apiKey;
    private static final String URLGetAccountState = "https://REGION.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/PUUID?api_key=" + apiKey;
    private static final String URLGetAccountEntries = "https://REGION.api.riotgames.com/lol/league/v4/entries/by-puuid/PUUID?api_key=" + apiKey;
    private static final String matchHistoryURL = "https://REGION.api.riotgames.com/lol/match/v5/matches/by-puuid/PUUID/ids?start=0&count=AMOUNT&api_key=" + apiKey;
    private static final String matchURL = "https://REGION.api.riotgames.com/lol/match/v5/matches/MATCHID?api_key=" + apiKey;
    private static final String URLGetActiveRegion = "https://europe.api.riotgames.com/riot/account/v1/region/by-game/lol/by-puuid/PUUID?api_key=" + apiKey;

    //ACCOUNT IDENTITY
    public AccountIdentityDTO getAccountIdentityFromPUUID(String puuid, String region) {
        String url = URLGetAccountIdentityFromPUUID;
        url = url.replace("PUUID", puuid);
        url = url.replace("REGION", region);
        return apiReader.getWithJackson(url, AccountIdentityDTO.class);
    }

    public AccountIdentityDTO getRiotAccountFromGameNameTaglineAndRegion(String region, String gameName, String tagLine) {
        String url = URLGetRiotAccountFromGameNameTaglineAndRegion;
        gameName = gameName.replace(" ", "%20");
        url = url.replace("REGION", region);
        url = url.replace("GAMENAME", gameName);
        url = url.replace("TAGLINE", tagLine);
        AccountIdentityDTO dto = apiReader.getWithJackson(url, AccountIdentityDTO.class);
        return dto;
    }

    //ACCOUNT STATE
    public AccountStateDTO getAccountState(String puuid, String region) {
        String url = URLGetAccountState;
        url = url.replace("PUUID", puuid);
        url = url.replace("REGION", region);
        return apiReader.getWithJackson(url, AccountStateDTO.class);
    }

    //ACCOUNT ENTRIES
    public AccountEntriesDTO[] getAccountEntries(String puuid, String region) {
        String url = URLGetAccountEntries;
        url = url.replace("PUUID", puuid);
        url = url.replace("REGION", region);
        return apiReader.getWithJackson(url, AccountEntriesDTO[].class);
    }

    //MATCH HISTORY IN IDs
    public String[] getMatchHistory(String region, String puuid, String amount) {
        String url = matchHistoryURL;
        url = url.replace("REGION", region);
        url = url.replace("PUUID", puuid);
        url = url.replace("AMOUNT", amount);
        return apiReader.getWithJackson(url, String[].class);
    }

    //MATCH FROM ID
    public MatchDTO getMatchFromId(String region, String matchId) {
        return matches.getMatch(region, matchId);
    }

    private static JsonNode downloadMatch(String region, String matchId) {
        String url = matchURL.replace("REGION", region).replace("MATCHID", matchId);
        return apiReader.getWithJackson(url, JsonNode.class);
    }

    // Background collection uses the same transport, application/method budgets and cooldowns.
    public JsonNode collectionLeague(String platform, String tier, String division, int page) {
        return apiReader.getWithJackson("https://" + platform.toLowerCase(java.util.Locale.ROOT)
                + ".api.riotgames.com/lol/league/v4/entries/RANKED_SOLO_5x5/" + tier + "/" + division
                + "?page=" + page + "&api_key=" + apiKey, JsonNode.class);
    }

    public String[] collectionIds(String platform, String puuid, long from, long to) {
        return apiReader.getWithJackson("https://" + getContinentFromRegion(platform)
                + ".api.riotgames.com/lol/match/v5/matches/by-puuid/"
                + java.net.URLEncoder.encode(puuid, java.nio.charset.StandardCharsets.UTF_8)
                + "/ids?queue=420&start=0&count=5&startTime=" + from + "&endTime=" + to + "&api_key=" + apiKey, String[].class);
    }

    public JsonNode collectionMatch(String platform, String matchId) {
        return downloadMatch(getContinentFromRegion(platform), matchId);
    }

    public JsonNode getTimeline(String routing, String matchId) {
        return apiReader.getWithJackson(matchURL.replace("REGION", routing).replace("MATCHID", matchId)
                .replace("?api_key=", "/timeline?api_key="), JsonNode.class);
    }

    //MATCH HISTORY IN LIST
    public List<MatchDTO> getMatchHistoryInMatchDTOs(String[] matchIds, String region) {
        List<MatchDTO> matchHistory = new ArrayList<>();
        for (String matchId : matchIds) {
            MatchDTO match = getMatchFromId(region, matchId);
            matchHistory.add(match);
        }
        return matchHistory;
    }

    //PLAYER ACTIVE REGION
    public String getActiveRegion(String puuid) {
        String url = URLGetActiveRegion;
        url = url.replace("PUUID", puuid);
        JsonNode response = apiReader.getWithJackson(url, JsonNode.class);

        JsonNode region = response.get("region");
        if (region == null || !region.isTextual() || region.asText().isBlank()) {
            throw new RiotApiException(HttpStatus.BAD_GATEWAY, "Riot API returned a missing or invalid region.");
        }
        return region.asText();
    }

    // Champion catalog requests use the current Data Dragon release.
    public List<String> getAllChampionIdWithJackson() {
        DataDragonClient client = new DataDragonClient();
        return client.getChampionIds(client.getLatestVersion());
    }

    public ChampionDTO getChampionWithId(String championId) {
        DataDragonClient client = new DataDragonClient();
        return client.getChampion(client.getLatestVersion(), championId);
    }

    //ACCOUNT PFP
    public String getProfileIconFromId(int iconId) {
        String iconURL = "https://ddragon.leagueoflegends.com/cdn/16.19.1/img/profileicon/ID.png";
        return iconURL.replace("ID", "" + iconId);
    }

    //CONTINENT GET
    public String getContinentFromRegion(String region) {
        String routing = RiotRegions.routing(region);
        if (routing == null) throw new app.exceptions.ApiException(HttpStatus.BAD_REQUEST, "Unsupported region.");
        return routing;
    }
}
