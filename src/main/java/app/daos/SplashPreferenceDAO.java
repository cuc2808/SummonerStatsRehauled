package app.daos;

import app.entities.User;
import app.entities.ChampionSkin;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;

public class SplashPreferenceDAO {
    private final EntityManagerFactory emf;
    public SplashPreferenceDAO(EntityManagerFactory emf) { this.emf = emf; }

    public ChampionSkin get(String username) {
        try (var em = emf.createEntityManager()) {
            String id = findUser(em, username).getSelectedSplashSkinId();
            return id == null ? null : em.find(ChampionSkin.class, id);
        }
    }

    public ChampionSkin set(String username, String skinId) {
        try (var em = emf.createEntityManager()) {
            var tx = em.getTransaction();
            tx.begin();
            try {
                User user = findUser(em, username);
                ChampionSkin skin = skinId == null ? null : em.find(ChampionSkin.class, skinId);
                if (skinId != null && skin == null) {
                    throw new ApiException(HttpStatus.NOT_FOUND, "Skin not found.");
                }
                user.setSelectedSplashSkinId(skinId);
                tx.commit();
                return skin;
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    private User findUser(EntityManager em, String username) {
        return em.createQuery("SELECT u FROM User u WHERE u.username = :username", User.class)
                .setParameter("username", username).getResultStream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
    }
}
