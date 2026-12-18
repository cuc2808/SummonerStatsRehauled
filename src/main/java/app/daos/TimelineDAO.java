package app.daos;

import app.config.HibernateConfig;
import jakarta.persistence.EntityManagerFactory;
import java.util.function.Supplier;

public class TimelineDAO {
    private final Supplier<EntityManagerFactory> factory;
    public TimelineDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public TimelineDAO(Supplier<EntityManagerFactory> factory) { this.factory = factory; }
    public String find(String id) {
        try (var em = factory.get().createEntityManager()) {
            var rows = em.createNativeQuery("SELECT CAST(details AS text) FROM match_timeline WHERE match_id=:id", String.class)
                    .setParameter("id", id).getResultList();
            return rows.isEmpty() ? null : (String) rows.getFirst();
        }
    }
    public void save(String id, String json) {
        try (var em = factory.get().createEntityManager()) {
            em.getTransaction().begin();
            try {
                em.createNativeQuery("INSERT INTO match_timeline(match_id,details) VALUES (:id,CAST(:details AS jsonb)) ON CONFLICT(match_id) DO NOTHING")
                        .setParameter("id", id).setParameter("details", json).executeUpdate();
                em.getTransaction().commit();
            } catch (RuntimeException e) {
                if (em.getTransaction().isActive()) em.getTransaction().rollback();
                throw e;
            }
        }
    }
}
