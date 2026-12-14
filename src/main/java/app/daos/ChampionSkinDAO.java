package app.daos;

import app.entities.Champion;
import app.entities.ChampionSkin;
import jakarta.persistence.EntityManagerFactory;
import java.util.List;

public class ChampionSkinDAO {
    private final EntityManagerFactory emf;
    public ChampionSkinDAO(EntityManagerFactory emf) { this.emf = emf; }

    public List<ChampionSkin> getByChampionId(String championId) {
        try (var em = emf.createEntityManager()) {
            return em.createQuery("SELECT s FROM ChampionSkin s WHERE s.championId = :id ORDER BY lower(s.name), s.id", ChampionSkin.class)
                    .setParameter("id", championId).getResultList();
        }
    }

    public ChampionSkin getById(String id) {
        try (var em = emf.createEntityManager()) { return em.find(ChampionSkin.class, id); }
    }

    // Publish the entire fetched catalog together, so failed downloads preserve the previous catalog.
    public void replaceCatalog(List<Champion> champions, List<ChampionSkin> skins) {
        try (var em = emf.createEntityManager()) {
            var tx = em.getTransaction();
            tx.begin();
            try {
                for (Champion champion : champions) em.merge(champion);
                em.createQuery("DELETE FROM ChampionSkin").executeUpdate();
                for (ChampionSkin skin : skins) em.persist(skin);
                tx.commit();
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }
}
