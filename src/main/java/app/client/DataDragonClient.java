package app.client;

import app.dtos.championdtos.ChampionDTO;
import app.exceptions.RiotApiException;
import com.fasterxml.jackson.databind.JsonNode;
import io.javalin.http.HttpStatus;
import java.util.ArrayList;
import java.util.List;

public class DataDragonClient {
    private final APIReader reader;
    private static final String CDN = "https://ddragon.leagueoflegends.com/";

    public DataDragonClient() { this(new APIReader()); }
    public DataDragonClient(APIReader reader) { this.reader = reader; }

    public String getLatestVersion() {
        String[] versions = reader.getWithJackson(CDN + "api/versions.json", String[].class);
        if (versions.length == 0 || versions[0] == null || !versions[0].matches("\\d+\\.\\d+\\.\\d+")) {
            throw invalidData();
        }
        return versions[0];
    }

    public List<String> getChampionIds(String version) {
        JsonNode data = reader.getWithJackson(CDN + "cdn/" + version + "/data/en_US/champion.json", JsonNode.class, "data");
        if (!data.isObject() || data.isEmpty()) throw invalidData();
        List<String> ids = new ArrayList<>();
        for (JsonNode champion : data) {
            String id = champion.path("id").asText();
            if (!id.matches("[A-Za-z0-9]+")) throw invalidData();
            ids.add(id);
        }
        return ids;
    }

    public ChampionDTO getChampion(String version, String id) {
        JsonNode details = reader.getWithJackson(CDN + "cdn/" + version + "/data/en_US/champion/" + id + ".json",
                JsonNode.class, "data", id);
        if (!details.isObject()) throw invalidData();
        ChampionDTO dto = reader.convertFromJson(details.toString(), ChampionDTO.class);
        dto.setDetails(details);
        return dto;
    }

    private RiotApiException invalidData() {
        return new RiotApiException(HttpStatus.BAD_GATEWAY, "Data Dragon returned invalid champion data.");
    }
}
