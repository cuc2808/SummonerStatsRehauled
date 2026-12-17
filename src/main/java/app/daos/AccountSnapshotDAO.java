package app.daos;

import app.entities.MatchPreview;
import app.entities.account.AccountEntries;
import app.entities.account.AccountIdentity;
import app.entities.account.AccountState;
import jakarta.persistence.EntityManager;

import java.util.Set;

import static app.config.HibernateConfig.emf;

/** Saves a fully fetched Riot account without replacing its identity or exposing partial refreshes. */
public class AccountSnapshotDAO {
    public void save(AccountIdentity identity, AccountState state,
                     AccountEntries[] entries, Set<MatchPreview> matches) {
        String puuid = identity.getPuuid();
        if (!puuid.equals(state.getPuuid())
                || java.util.Arrays.stream(entries).anyMatch(entry -> !puuid.equals(entry.getPuuid()))
                || matches.stream().anyMatch(match -> !puuid.equals(match.getPuuid()))) {
            throw new IllegalArgumentException("An account snapshot must belong to one player.");
        }
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();
            try {
                // Also serialize first-time imports: there is no existing row to lock in that case.
                em.createNativeQuery("SELECT 1 FROM pg_advisory_xact_lock(hashtext(:puuid))", Integer.class)
                        .setParameter("puuid", puuid).getSingleResult();

                AccountIdentity existing = em.createQuery(
                                "FROM AccountIdentity WHERE puuid = :puuid", AccountIdentity.class)
                        .setParameter("puuid", puuid).getResultStream().findFirst().orElse(null);
                if (existing == null) {
                    em.persist(identity);
                } else {
                    identity.setId(existing.getId());
                    existing.setGameName(identity.getGameName());
                    existing.setTagLine(identity.getTagLine());
                    existing.setRegion(identity.getRegion());
                }

                AccountState existingState = em.createQuery(
                                "FROM AccountState WHERE puuid = :puuid", AccountState.class)
                        .setParameter("puuid", puuid).getResultStream().findFirst().orElse(null);
                if (existingState == null) {
                    em.persist(state);
                } else {
                    state.setId(existingState.getId());
                    existingState.setProfileIconId(state.getProfileIconId());
                    existingState.setSummonerLevel(state.getSummonerLevel());
                    existingState.setRevisionDate(state.getRevisionDate());
                }

                // An account can become unranked after a transfer. Remove obsolete queues as well.
                em.createQuery("DELETE FROM AccountEntries WHERE puuid = :puuid")
                        .setParameter("puuid", puuid).executeUpdate();
                em.createQuery("DELETE FROM MatchPreview WHERE puuid = :puuid")
                        .setParameter("puuid", puuid).executeUpdate();
                for (AccountEntries entry : entries) em.persist(entry);
                for (MatchPreview match : matches) em.persist(match);
                em.getTransaction().commit();
            } catch (RuntimeException exception) {
                if (em.getTransaction().isActive()) em.getTransaction().rollback();
                throw exception;
            }
        }
    }
}
