package app.daos;

import app.dtos.UserProfileDTO;
import app.entities.User;
import app.entities.TrackedAccount;
import app.entities.account.AccountIdentity;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.LockModeType;
import java.util.function.BiConsumer;

public class UserProfileDAO {
    private final EntityManagerFactory emf;
    public UserProfileDAO(EntityManagerFactory emf) { this.emf = emf; }

    public UserProfileDTO get(String username) {
        try (var em = emf.createEntityManager()) {
            return profile(em, find(em, username, false));
        }
    }

    public UserProfileDTO track(String username, TrackedAccount account) {
        return change(username, (user, em) -> user.trackAccount(account));
    }

    public UserProfileDTO untrack(String username, TrackedAccount account) {
        return change(username, (user, em) -> user.stopTrackingAccount(account));
    }

    public UserProfileDTO setProfilePic(String username, String id) {
        return change(username, (user, em) -> user.setProfilePicId(id));
    }

    public UserProfileDTO updateProfile(String username, String displayName, String profilePicId) {
        return change(username, (user, em) -> {
            user.setDisplayName(displayName);
            user.setProfilePicId(profilePicId);
        });
    }

    public UserProfileDTO setMainAccount(String username, String puuid) {
        return change(username, (user, em) -> {
            if (findAccount(em, puuid) == null) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Main account not found.");
            }
            user.setMainAccount(puuid);
        });
    }

    public UserProfileDTO clearMainAccount(String username) {
        return change(username, (user, em) -> user.setMainAccountPuuid(null));
    }

    private UserProfileDTO change(String username, BiConsumer<User, EntityManager> update) {
        try (var em = emf.createEntityManager()) {
            var tx = em.getTransaction();
            tx.begin();
            try {
                User user = find(em, username, true);
                update.accept(user, em);
                UserProfileDTO profile = profile(em, user);
                tx.commit();
                return profile;
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    private UserProfileDTO profile(EntityManager em, User user) {
        return UserProfileDTO.from(user, user.getMainAccountPuuid() == null ? null : findAccount(em, user.getMainAccountPuuid()));
    }

    private AccountIdentity findAccount(EntityManager em, String puuid) {
        return em.createQuery(
                "SELECT a FROM AccountIdentity a WHERE a.puuid = :puuid", AccountIdentity.class)
                .setParameter("puuid", puuid)
                .getResultStream().findFirst().orElse(null);
    }

    private User find(EntityManager em, String username, boolean lock) {
        var query = em.createQuery("SELECT u FROM User u WHERE u.username = :username", User.class)
                .setParameter("username", username);
        if (lock) query.setLockMode(LockModeType.PESSIMISTIC_WRITE);
        return query.getResultStream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
    }
}
