package app.daos;

import app.dtos.UserProfileDTO;
import app.entities.User;
import app.entities.TrackedAccount;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.LockModeType;
import java.util.function.Consumer;

public class UserProfileDAO {
    private final EntityManagerFactory emf;
    public UserProfileDAO(EntityManagerFactory emf) { this.emf = emf; }

    public UserProfileDTO get(String username) {
        try (var em = emf.createEntityManager()) {
            return UserProfileDTO.from(find(em, username, false));
        }
    }

    public UserProfileDTO track(String username, TrackedAccount account) {
        return change(username, user -> user.trackAccount(account));
    }

    public UserProfileDTO untrack(String username, TrackedAccount account) {
        return change(username, user -> user.stopTrackingAccount(account));
    }

    public UserProfileDTO setProfilePic(String username, String id) {
        return change(username, user -> user.setProfilePicId(id));
    }

    public UserProfileDTO updateProfile(String username, String displayName, String profilePicId) {
        return change(username, user -> {
            user.setDisplayName(displayName);
            user.setProfilePicId(profilePicId);
        });
    }

    private UserProfileDTO change(String username, Consumer<User> update) {
        try (var em = emf.createEntityManager()) {
            var tx = em.getTransaction();
            tx.begin();
            try {
                User user = find(em, username, true);
                update.accept(user);
                UserProfileDTO profile = UserProfileDTO.from(user);
                tx.commit();
                return profile;
            } catch (RuntimeException e) {
                if (tx.isActive()) tx.rollback();
                throw e;
            }
        }
    }

    private User find(EntityManager em, String username, boolean lock) {
        var query = em.createQuery("SELECT u FROM User u WHERE u.username = :username", User.class)
                .setParameter("username", username);
        if (lock) query.setLockMode(LockModeType.PESSIMISTIC_WRITE);
        return query.getResultStream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
    }
}
