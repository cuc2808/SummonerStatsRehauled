package app.service;

import app.daos.StatisticsDAO;
import app.daos.StatisticsDAO.*;
import app.dtos.statistics.StatisticsDTO.ChampionReference;
import app.entities.MatchBan;
import app.entities.MatchParticipant;
import app.mappers.MatchDocument;
import app.support.StatisticsFixture;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class StatisticsServiceTest {
    @Test void matchupsCompareOneOpponentInTheSamePositionWithAtLeastTwentyResults() {
        var data = matchupData(20, false);
        var result = service(data).champion("Ahri", StatisticsFilter.parse(Map.of(), true));
        assertEquals(40, result.statistics().gamesPlayed()); assertFalse(result.sample().lowSample());
        assertEquals(1, result.strongAgainst().size()); assertEquals(1, result.weakAgainst().size());
        var strong = result.strongAgainst().getFirst(); var weak = result.weakAgainst().getFirst();
        assertEquals("Lux", strong.champion().id()); assertEquals(20, strong.gamesPlayed()); assertEquals(80, strong.winRate());
        assertEquals("Garen", weak.champion().id()); assertEquals(20, weak.gamesPlayed()); assertEquals(20, weak.winRate());
    }

    @Test void ambiguousPositionsAndSmallMatchupSamplesAreNotPresentedAsRecommendations() {
        var small = service(matchupData(19, false)).champion("Ahri", StatisticsFilter.parse(Map.of(), true));
        assertTrue(small.strongAgainst().isEmpty()); assertTrue(small.weakAgainst().isEmpty());
        var ambiguous = service(matchupData(20, true)).champion("Ahri", StatisticsFilter.parse(Map.of(), true));
        assertTrue(ambiguous.strongAgainst().isEmpty()); assertTrue(ambiguous.weakAgainst().isEmpty());
    }

    @Test void invalidPlayerIdentifiersAreRejectedBeforeDatabaseWork() {
        var service = new StatisticsService(new StatisticsDAO(() -> { fail("Must validate first"); return null; }));
        for (String id : new String[]{"a/b", "' OR 1=1", "", "x".repeat(256)})
            assertThrows(app.exceptions.ApiException.class, () -> service.player(id, StatisticsFilter.parse(Map.of(), false)));
    }

    @Test void unknownCatalogChampionsHaveNoInventedNavigationId() {
        var data = matchupData(1, false);
        data.participants().getFirst().setChampionId(99999);
        data.participants().getFirst().setChampionName("New champion");
        var result = service(data).player("player-1", StatisticsFilter.parse(Map.of(), false));
        var unknown = result.champions().stream().filter(c -> c.champion().key() == 99999).findFirst().orElseThrow();
        assertNull(unknown.champion().id()); assertEquals("New champion", unknown.champion().name());
    }

    private Dataset matchupData(int perOpponent, boolean ambiguous) {
        List<Game> games = new ArrayList<>(); List<MatchParticipant> participants = new ArrayList<>(); List<MatchBan> bans = new ArrayList<>();
        for (int i = 0; i < perOpponent * 2; i++) {
            String id = "EUN1_" + (i + 1);
            var raw = StatisticsFixture.match(id, 1800, StatisticsFixture.BASE + i);
            boolean strong = i < perOpponent;
            boolean win = strong ? i % 5 != 0 : i % 5 == 0;
            StatisticsFixture.player(raw, 0).put("win", win);
            StatisticsFixture.player(raw, 5).put("championId", strong ? 99 : 86).put("championName", strong ? "Lux" : "Garen");
            if (ambiguous) StatisticsFixture.player(raw, strong ? 1 : 6).put("teamPosition", "MIDDLE");
            var document = MatchDocument.from(id, raw);
            games.add(new Game(id, StatisticsFixture.BASE + i, 1800, true));
            participants.addAll(document.participants()); bans.addAll(document.bans());
        }
        return new Dataset(games, participants, bans, Map.of(103, new ChampionReference("Ahri", 103, "Ahri"),
                99, new ChampionReference("Lux", 99, "Lux"), 86, new ChampionReference("Garen", 86, "Garen")), games.size());
    }
    private StatisticsService service(Dataset data) {
        return new StatisticsService(new StatisticsDAO(() -> { throw new AssertionError("Unit test only"); }) {
            @Override public Dataset load(String puuid, StatisticsFilter filter) { return data; }
        });
    }
}
