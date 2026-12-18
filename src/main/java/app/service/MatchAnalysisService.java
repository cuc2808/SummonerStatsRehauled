package app.service;

import app.client.RiotApiClient;
import app.config.HibernateConfig;
import app.daos.*;
import app.dtos.matchdtos.MatchAnalysisDTO.*;
import app.dtos.statistics.StatisticsDTO.ChampionReference;
import app.exceptions.ApiException;
import app.mappers.MatchAnalysisMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.http.HttpStatus;
import java.util.Map;
import java.util.function.BiConsumer;
import java.util.function.Supplier;

public class MatchAnalysisService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final MatchRecordDAO archive;
    private final MatchHistoryDAO history;
    private final Supplier<Map<Integer, ChampionReference>> catalog;
    private final BiConsumer<String, String> importer;
    private final MatchAnalysisMapper mapper = new MatchAnalysisMapper();
    public MatchAnalysisService() {
        this(new MatchRecordDAO(), new MatchHistoryDAO(),
                () -> new ChampionDAO(HibernateConfig.getEntityManagerFactory()).getReferences(),
                (region, id) -> new RiotApiClient().getMatchFromId(region, id));
    }
    public MatchAnalysisService(MatchRecordDAO archive, MatchHistoryDAO history,
                                Supplier<Map<Integer, ChampionReference>> catalog, BiConsumer<String, String> importer) {
        this.archive = archive; this.history = history; this.catalog = catalog; this.importer = importer;
    }
    public Details details(String region, String id) {
        String routing = MatchService.routingFor(region, id);
        String raw = archive.findJson(id);
        if (raw == null) { importer.accept(routing, id); raw = archive.findJson(id); }
        if (raw == null) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Match details are not yet available.");
        return decode(raw, catalog.get());
    }
    public Page history(String puuid, int offset, int limit) {
        return history(puuid, MatchHistoryFilter.parse(Map.of("offset",java.util.List.of(""+offset),"limit",java.util.List.of(""+limit))));
    }
    public Page history(String puuid, MatchHistoryFilter filter) {
        int offset = filter.offset(), limit = filter.limit();
        if (puuid == null || !puuid.matches("[A-Za-z0-9_-]{1,255}") || offset < 0 || offset > 10000 || limit < 1 || limit > 20)
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid match history parameters.");
        var records = history.page(puuid, filter);
        var references = catalog.get();
        var cards = records.stream().limit(limit).map(record -> mapper.card(decode(record.getDetailsJson(), references), puuid)).toList();
        return new Page(cards, offset, limit, records.size() > limit);
    }
    private Details decode(String raw, Map<Integer, ChampionReference> references) {
        try { return mapper.map(JSON.readTree(raw), references); }
        catch (JsonProcessingException e) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not read archived match data."); }
    }
}
