package app.daos;

import app.config.HibernateConfig;
import app.mappers.MatchDocument;
import app.service.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManagerFactory;
import java.util.function.Supplier;

/** Additional collection metadata; match writes retain the existing archive transaction. */
public final class CollectionDAO implements MatchCollector.Store {
    private static final ObjectMapper JSON=new ObjectMapper();
    private final Supplier<EntityManagerFactory> factory;
    private final MatchRecordDAO matches;
    public CollectionDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public CollectionDAO(Supplier<EntityManagerFactory> factory) {
        this.factory=factory; this.matches=new MatchRecordDAO(factory);
    }
    public CollectionState load() {
        try (var em=factory.get().createEntityManager()) {
            var rows=em.createNativeQuery("SELECT CAST(progress AS text) FROM collection_state WHERE id=1",String.class).getResultList();
            return rows.isEmpty()?new CollectionState():JSON.readValue((String)rows.getFirst(),CollectionState.class);
        } catch (JsonProcessingException e) { throw new IllegalStateException("Invalid collector checkpoint"); }
    }
    public void checkpoint(CollectionState state) {
        String json;
        try { json=JSON.writeValueAsString(state); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Cannot encode collector checkpoint"); }
        try (var em=factory.get().createEntityManager()) {
            em.getTransaction().begin();
            try {
                em.createNativeQuery("INSERT INTO collection_state(id,progress) VALUES (1,CAST(:progress AS jsonb)) ON CONFLICT(id) DO UPDATE SET progress=EXCLUDED.progress,updated_at=now()")
                        .setParameter("progress",json).executeUpdate();
                em.getTransaction().commit();
            } catch (RuntimeException e) { if (em.getTransaction().isActive()) em.getTransaction().rollback(); throw e; }
        }
    }
    public boolean full(CollectionConfig config) {
        try (var em=factory.get().createEntityManager()) {
            Object[] row=(Object[]) em.createNativeQuery("SELECT (SELECT count(*) FROM match_record),pg_database_size(current_database())",Object[].class).getSingleResult();
            return ((Number)row[0]).longValue()>=config.archiveLimit() || ((Number)row[1]).longValue()>=config.databaseBytes();
        }
    }
    public String participant(String platform,int offset) {
        try (var em=factory.get().createEntityManager()) {
            var rows=em.createNativeQuery("SELECT DISTINCT p.puuid FROM match_participant p JOIN match_record m ON m.match_id=p.match_id WHERE m.platform_id=:platform AND m.queue_id=420 ORDER BY p.puuid",String.class)
                    .setParameter("platform",platform).setFirstResult(offset).setMaxResults(1).getResultList();
            return rows.isEmpty()?null:(String)rows.getFirst();
        }
    }
    public boolean exists(String id) {
        try (var em=factory.get().createEntityManager()) {
            return !em.createNativeQuery("SELECT match_id FROM match_record WHERE match_id=:id",String.class).setParameter("id",id).getResultList().isEmpty();
        }
    }
    public void save(MatchDocument document) { matches.save(document); }
    public void provenance(String id,CollectionState.Seed seed) {
        try (var em=factory.get().createEntityManager()) {
            em.getTransaction().begin();
            try {
                em.createNativeQuery("INSERT INTO collection_match_source(match_id,source,seed_puuid,platform,observed_tier,observed_division,observed_at) VALUES (:id,:source,:puuid,:platform,:tier,:division,to_timestamp(:observed/1000.0)) ON CONFLICT(match_id) DO NOTHING")
                        .setParameter("id",id).setParameter("source",seed.source()).setParameter("puuid",seed.puuid())
                        .setParameter("platform",seed.platform()).setParameter("tier",seed.tier()).setParameter("division",seed.division())
                        .setParameter("observed",seed.observedAt()).executeUpdate();
                em.getTransaction().commit();
            } catch (RuntimeException e) { if (em.getTransaction().isActive()) em.getTransaction().rollback(); throw e; }
        }
    }
}
