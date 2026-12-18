package app.daos;

import app.config.HibernateConfig;
import app.dtos.statistics.StatisticsDTO.ChampionReference;
import app.entities.MatchBan;
import app.entities.MatchParticipant;
import app.service.StatisticsFilter;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.Query;
import java.util.*;
import java.util.function.Supplier;

/** Bounded projections only: reading statistics never downloads Riot data or full match JSON. */
public class StatisticsDAO {
    public record Game(String matchId, long creation, long seconds, boolean bansAvailable) {}
    public record Dataset(List<Game> games, List<MatchParticipant> participants, List<MatchBan> bans,
                          Map<Integer, ChampionReference> catalog, long availableGames) {}
    private final Supplier<EntityManagerFactory> factory;
    public StatisticsDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public StatisticsDAO(Supplier<EntityManagerFactory> factory) { this.factory = factory; }

    public Dataset load(String puuid, StatisticsFilter filter) {
        try (var em = factory.get().createEntityManager()) {
            em.getTransaction().begin();
            try {
                // Count, sample, participants and bans must describe the same archive snapshot.
                em.createNativeQuery("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY").executeUpdate();
                Map<String, Object> parameters = new LinkedHashMap<>();
                parameters.put("queue", filter.queueId());
                StringBuilder where = new StringBuilder("""
                        WHERE m.queue_id = :queue AND m.game_duration > 300
                        AND NOT EXISTS (SELECT 1 FROM match_participant r WHERE r.match_id = m.match_id AND r.early_surrender = true)
                        AND lower(COALESCE(m.details #>> '{info,endOfGameResult}', '')) NOT IN ('abort', 'aborted')
                        """);
                add(where, parameters, "m.platform_id = :region", "region", filter.region() == null ? null : filter.region().toUpperCase(Locale.ROOT));
                add(where, parameters, "m.patch = :patch", "patch", filter.patch());
                add(where, parameters, "m.game_mode = :mode", "mode", filter.gameMode());
                add(where, parameters, "m.game_creation >= :fromTime", "fromTime", filter.from());
                add(where, parameters, "m.game_creation < :toTime", "toTime", filter.to());
                StringBuilder participant = new StringBuilder("SELECT 1 FROM match_participant p WHERE p.match_id = m.match_id");
                add(participant, parameters, "p.puuid = :puuid", "puuid", puuid);
                add(participant, parameters, "p.team_position = :role", "role", filter.role());
                add(participant, parameters, "p.champion_id = (SELECT c.key FROM champion c WHERE c.id = :champion)", "champion", filter.champion());
                where.append(" AND EXISTS (").append(participant).append(")");
                long available = ((Number) bind(em.createNativeQuery("SELECT count(*) FROM match_record m " + where), parameters).getSingleResult()).longValue();
                // A missing bans array is unknown, while an explicit no-ban (-1) is still known data.
                String coverage = """
                        CASE WHEN jsonb_typeof(m.details #> '{info,teams}') = 'array'
                        AND jsonb_array_length(m.details #> '{info,teams}') > 0 THEN
                            NOT EXISTS (SELECT 1 FROM jsonb_array_elements(m.details #> '{info,teams}') t
                                WHERE CASE WHEN jsonb_typeof(t->'bans') = 'array'
                                    THEN jsonb_array_length(t->'bans') = 0 ELSE true END)
                        ELSE false END
                        """;
                @SuppressWarnings("unchecked")
                List<Object[]> rows = bind(em.createNativeQuery("SELECT m.match_id, m.game_creation, m.game_duration, " + coverage
                        + " FROM match_record m " + where + " ORDER BY m.game_creation DESC, m.match_id DESC"), parameters)
                        .setMaxResults(filter.limit()).getResultList();
                List<Game> games = rows.stream().map(row -> new Game((String) row[0], ((Number) row[1]).longValue(),
                        ((Number) row[2]).longValue(), Boolean.TRUE.equals(row[3]))).toList();
                List<String> ids = games.stream().map(Game::matchId).toList();
                List<MatchParticipant> players = ids.isEmpty() ? List.of() : em.createQuery(
                        "FROM MatchParticipant p WHERE p.matchId IN :ids ORDER BY p.matchId, p.participantId", MatchParticipant.class)
                        .setParameter("ids", ids).getResultList();
                List<MatchBan> bans = ids.isEmpty() ? List.of() : em.createQuery(
                        "FROM MatchBan b WHERE b.matchId IN :ids", MatchBan.class).setParameter("ids", ids).getResultList();
                @SuppressWarnings("unchecked")
                List<Object[]> champions = em.createNativeQuery("SELECT id, key, name FROM champion").getResultList();
                Map<Integer, ChampionReference> catalog = new HashMap<>();
                for (Object[] row : champions) {
                    int key = ((Number) row[1]).intValue();
                    catalog.put(key, new ChampionReference((String) row[0], key, (String) row[2]));
                }
                em.getTransaction().commit();
                return new Dataset(games, List.copyOf(players), List.copyOf(bans), Map.copyOf(catalog), available);
            } catch (RuntimeException e) {
                if (em.getTransaction().isActive()) em.getTransaction().rollback();
                throw e;
            }
        }
    }

    private static void add(StringBuilder sql, Map<String, Object> parameters, String clause, String name, Object value) {
        if (value != null) { sql.append(" AND ").append(clause); parameters.put(name, value); }
    }
    private static Query bind(Query query, Map<String, Object> parameters) {
        parameters.forEach(query::setParameter); return query;
    }
}
