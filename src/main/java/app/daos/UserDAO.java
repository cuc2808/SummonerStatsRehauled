package app.daos;

import app.config.HibernateConfig;
import app.dtos.accountdtos.AccountPreviewDTO;
import app.entities.Role;
import app.entities.User;
import app.exceptions.ApiException;
import io.javalin.http.HttpStatus;
import jakarta.persistence.LockModeType;
import io.javalin.validation.ValidationException;
import jakarta.persistence.EntityManager;
import org.hibernate.Hibernate;

import static app.config.HibernateConfig.emf;

public class UserDAO implements IUserDAO {
    //Instances
        EntityManager em = HibernateConfig.getEntityManagerFactory().createEntityManager();

    public record AdminUser(long id, String username, String displayName, java.util.Set<String> roles) {}
    public record UserPage(java.util.List<AdminUser> users, long total, int offset, int limit) {}
    public UserPage listUsers(int offset, int limit) {
        try (EntityManager manager = HibernateConfig.getEntityManagerFactory().createEntityManager()) {
            var users = manager.createQuery("SELECT u FROM User u ORDER BY u.id", User.class)
                    .setFirstResult(offset).setMaxResults(limit).getResultList().stream()
                    .map(u -> new AdminUser(u.getId(), u.getUsername(), u.getDisplayName(), u.getRolesAsStrings())).toList();
            long total = manager.createQuery("SELECT count(u) FROM User u", Long.class).getSingleResult();
            return new UserPage(users, total, offset, limit);
        }
    }

    public void deleteUser(String actor, long id, String confirmation) {
        try (EntityManager manager = HibernateConfig.getEntityManagerFactory().createEntityManager()) {
            var tx = manager.getTransaction(); tx.begin();
            try {
                // Serialize admin deletions to keep the administrator invariant under concurrent requests.
                manager.createQuery("SELECT r FROM Role r WHERE upper(r.role) = 'ADMIN'", Role.class)
                        .setLockMode(LockModeType.PESSIMISTIC_WRITE).getResultList();
                User current = manager.createQuery("SELECT u FROM User u WHERE u.username = :name", User.class)
                        .setParameter("name", actor).getResultStream().findFirst().orElse(null);
                if (current == null || current.getRolesAsStrings().stream().noneMatch(r -> r.equalsIgnoreCase("ADMIN")))
                    throw new ApiException(HttpStatus.FORBIDDEN, "Administrator access is required.");
                User target = manager.find(User.class, id, LockModeType.PESSIMISTIC_WRITE);
                if (target == null) throw new ApiException(HttpStatus.NOT_FOUND, "User not found.");
                if (target.getId() == current.getId())
                    throw new ApiException(HttpStatus.CONFLICT, "You cannot delete your own account from administration.");
                if (confirmation == null || !confirmation.equals(target.getUsername()))
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Confirm the exact username before deleting.");
                if (target.getRolesAsStrings().stream().anyMatch(r -> r.equalsIgnoreCase("ADMIN"))
                        && manager.createQuery("SELECT count(distinct u.id) FROM User u JOIN u.roles r WHERE upper(r.role) = 'ADMIN'", Long.class).getSingleResult() <= 1)
                    throw new ApiException(HttpStatus.CONFLICT, "The last administrator cannot be deleted.");
                manager.remove(target);
                tx.commit();
            } catch (RuntimeException failure) {
                if (tx.isActive()) tx.rollback();
                throw failure;
            }
        }
    }

    public User findForSession(String username) {
        try (EntityManager manager = HibernateConfig.getEntityManagerFactory().createEntityManager()) {
            var user = manager.createQuery("SELECT u FROM User u WHERE u.username = :name", User.class)
                    .setParameter("name", username).getResultStream().findFirst().orElse(null);
            if (user != null) Hibernate.initialize(user.getRoles());
            return user;
        }
    }

    public AccountPreviewDTO getAccountPreview(String puuid) {
        return em.createQuery("""
        SELECT new app.dtos.AccountPreviewDTO(
            ai.puuid,
            ai.gameName,
            ai.tagLine,
            ai.region,
            s.profileIconId,
            e.rank
        )
        FROM AccountOverview ao
        JOIN ao.accountIdentity ai
        JOIN ao.accountState s
        JOIN ao.accountEntries e
        WHERE ai.puuid = :puuid
        AND e.queueType = 'RANKED_SOLO_5x5'
        """, AccountPreviewDTO.class)
                .setParameter("puuid", puuid)
                .getSingleResult();
    }

    @Override
    public User getVerifiedUser(String username, String password) throws ValidationException {
        try (EntityManager em = emf.createEntityManager()) {

            User user = em.createQuery(
                            "SELECT u FROM User u WHERE u.username = :username",
                            User.class)
                    .setParameter("username", username)
                    .getResultStream()
                    .findFirst()
                    .orElse(null);
            if (user == null || !user.verifyPassword(password)) {
                return null;
            }
            Hibernate.initialize(user.getRoles());
            return user;
        }
    }

    @Override
    public User createUser(String username, String password) {
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();
            User user = new User(username, password);
            Role userRole = em.createQuery(
                            "SELECT r FROM Role r WHERE r.role = :role",
                            Role.class
                    )
                    .setParameter("role", "USER")
                    .getResultStream()
                    .findFirst()
                    .orElseGet(() -> {
                        Role role = new Role("USER");
                        em.persist(role);
                        return role;
                    });

            user.addRole(userRole);

            em.persist(user);
            em.getTransaction().commit();

            return user;
        }
    }

    @Override
    public Role createRole(String role) {
        try (EntityManager em = emf.createEntityManager()) {

            Role newRole = new Role(role);

            em.getTransaction().begin();
            em.persist(newRole);
            em.getTransaction().commit();

            return newRole;
        }
    }

    @Override
    public User addUserRole(String username, String role) {
        try (EntityManager em = emf.createEntityManager()) {

            User user = em.createQuery(
                            "SELECT u FROM User u WHERE u.username = :username",
                            User.class)
                    .setParameter("username", username)
                    .getSingleResult();

            Role roleEntity = em.createQuery(
                            "SELECT r FROM Role r WHERE r.role = :role",
                            Role.class)
                    .setParameter("role", role)
                    .getSingleResult();

            em.getTransaction().begin();

            user.addRole(roleEntity);

            em.merge(user);

            em.getTransaction().commit();

            return user;
        }
    }
}
