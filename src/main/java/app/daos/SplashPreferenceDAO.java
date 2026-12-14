package app.daos;

import app.entities.User;
import app.entities.ChampionSkin;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.LockModeType;
import java.util.function.BiConsumer;
import java.util.function.Function;

public class SplashPreferenceDAO {
    private final EntityManagerFactory emf;
    public SplashPreferenceDAO(EntityManagerFactory emf) { this.emf = emf; }

    public ChampionSkin get(String username) {
        return get(username, User::getSelectedSplashSkinId);
    }

    public ChampionSkin getMainAccountSplash(String username) {
        return get(username, User::getMainAccountSplashSkinId);
    }

    private ChampionSkin get(String username, Function<User, String> preference) {
        try (var em = emf.createEntityManager()) {
            String id = preference.apply(findUser(em, username, false));
            return id == null ? null : em.find(ChampionSkin.class, id);
        }
    }

    public ChampionSkin set(String username, String skinId) {
        return set(username, skinId, User::setSelectedSplashSkinId);
    }

    public ChampionSkin setMainAccountSplash(String username, String skinId) {
        return set(username, skinId, User::setMainAccountSplashSkinId);
    }

    private ChampionSkin set(String username, String skinId, BiConsumer<User, String> preference) {
        try (var em = emf.createEntityManager()) {
            var tx = em.getTransaction();
            tx.begin();
            try {
                User user = findUser(em, username, true);
                ChampionSkin skin = skinId == null ? null : em.find(ChampionSkin.class, skinId);
                if (skinId != null && skin == null) {
                    throw new ApiException(HttpStatus.NOT_FOUND, "Skin not found.");
                }
                preference.accept(user, skinId);
                tx.commit();
                return skin;
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    private User findUser(EntityManager em, String username, boolean lock) {
        var query = em.createQuery("SELECT u FROM User u WHERE u.username = :username", User.class)
                .setParameter("username", username);
        if (lock) query.setLockMode(LockModeType.PESSIMISTIC_WRITE);
        return query.getResultStream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
    }
}
