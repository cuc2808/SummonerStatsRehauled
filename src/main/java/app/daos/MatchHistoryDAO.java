package app.daos;

import app.config.HibernateConfig;
import app.entities.MatchRecord;
import jakarta.persistence.EntityManagerFactory;
import java.util.List;
import java.util.function.Supplier;

public class MatchHistoryDAO {
    private final Supplier<EntityManagerFactory> factory;
    public MatchHistoryDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public MatchHistoryDAO(Supplier<EntityManagerFactory> factory) { this.factory = factory; }
    public List<MatchRecord> page(String puuid, int offset, int limit) {
        try (var em = factory.get().createEntityManager()) {
            return em.createQuery("""
                    SELECT m FROM MatchRecord m WHERE EXISTS
                    (SELECT 1 FROM MatchParticipant p WHERE p.matchId = m.matchId AND p.puuid = :puuid)
                    ORDER BY m.gameCreation DESC, m.matchId DESC
                    """, MatchRecord.class).setParameter("puuid", puuid).setFirstResult(offset).setMaxResults(limit + 1).getResultList();
        }
    }
}
