package app.daos;

import app.config.HibernateConfig;
import app.entities.MatchRecord;
import app.mappers.MatchDocument;
import jakarta.persistence.EntityManagerFactory;
import java.util.function.Supplier;

/** A completed match and all statistical projections are committed together. */
public class MatchRecordDAO {
    private final Supplier<EntityManagerFactory> factory;

    public MatchRecordDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public MatchRecordDAO(Supplier<EntityManagerFactory> factory) { this.factory = factory; }

    public String findJson(String matchId) {
        try (var em = factory.get().createEntityManager()) {
            MatchRecord record = em.find(MatchRecord.class, matchId);
            return record == null ? null : record.getDetailsJson();
        }
    }

    public void save(MatchDocument document) {
        try (var em = factory.get().createEntityManager()) {
            em.getTransaction().begin();
            try {
                // Different profiles/processes may discover the same match simultaneously.
                em.createNativeQuery("SELECT 1 FROM pg_advisory_xact_lock(hashtext(:key))", Integer.class)
                        .setParameter("key", "match:" + document.record().getMatchId()).getSingleResult();
                if (em.find(MatchRecord.class, document.record().getMatchId()) == null) {
                    em.persist(document.record());
                    document.participants().forEach(em::persist);
                    document.bans().forEach(em::persist);
                }
                em.getTransaction().commit();
            } catch (RuntimeException exception) {
                if (em.getTransaction().isActive()) em.getTransaction().rollback();
                throw exception;
            }
        }
    }
}
