package app.daos;

import app.entities.MatchPreview;
import app.entities.MatchPreviewId;
import jakarta.persistence.EntityManager;

import java.util.Set;
import java.util.stream.Collectors;

import static app.config.HibernateConfig.emf;

public class MatchPreviewDAO implements IDAO<MatchPreview, MatchPreviewId> {

    @Override
    public MatchPreview save(MatchPreview matchPreview) {
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();
            try {
                // Retries and overlapping requests can save the same player's match again.
                em.createNativeQuery("""
                        INSERT INTO matchpreview
                            (matchid, puuid, region, championid, win, kills, deaths, assists, gameduration, gamecreation)
                        VALUES
                            (:matchId, :puuid, :region, :championId, :win, :kills, :deaths, :assists, :gameDuration, :gameCreation)
                        ON CONFLICT (matchid, puuid) DO UPDATE SET
                            region = EXCLUDED.region,
                            championid = EXCLUDED.championid,
                            win = EXCLUDED.win,
                            kills = EXCLUDED.kills,
                            deaths = EXCLUDED.deaths,
                            assists = EXCLUDED.assists,
                            gameduration = EXCLUDED.gameduration,
                            gamecreation = EXCLUDED.gamecreation
                        """)
                        .setParameter("matchId", matchPreview.getMatchId())
                        .setParameter("puuid", matchPreview.getPuuid())
                        .setParameter("region", matchPreview.getRegion())
                        .setParameter("championId", matchPreview.getChampionId())
                        .setParameter("win", matchPreview.isWin())
                        .setParameter("kills", matchPreview.getKills())
                        .setParameter("deaths", matchPreview.getDeaths())
                        .setParameter("assists", matchPreview.getAssists())
                        .setParameter("gameDuration", matchPreview.getGameDuration())
                        .setParameter("gameCreation", matchPreview.getGameCreation())
                        .executeUpdate();
                em.getTransaction().commit();
                return matchPreview;
            } catch (RuntimeException exception) {
                if (em.getTransaction().isActive()) {
                    em.getTransaction().rollback();
                }
                throw exception;
            }
        }
    }

    @Override
    public Set<MatchPreview> get() {
        try (EntityManager em = emf.createEntityManager()) {
            return em.createQuery(
                    "SELECT m FROM MatchPreview m",
                    MatchPreview.class
            ).getResultStream().collect(Collectors.toSet());
        }
    }

    @Override
    public MatchPreview getByID(MatchPreviewId id) {
        try (EntityManager em = emf.createEntityManager()) {
            return em.find(MatchPreview.class, id);
        }
    }

    public Set<MatchPreview> getByPuuid(String puuid) {
        try (EntityManager em = emf.createEntityManager()) {
            return em.createQuery(
                            "SELECT m FROM MatchPreview m " +
                                    "WHERE m.puuid = :puuid " +
                                    "ORDER BY m.gameCreation DESC",
                            MatchPreview.class
                    )
                    .setParameter("puuid", puuid)
                    .setMaxResults(20)
                    .getResultStream()
                    .collect(Collectors.toSet());
        }
    }

    @Override
    public MatchPreview update(MatchPreview matchPreview) {
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();
            MatchPreview updated = em.merge(matchPreview);
            em.getTransaction().commit();
            return updated;
        }
    }

    @Override
    public void delete(MatchPreview matchPreview) {
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();

            MatchPreview managed = em.merge(matchPreview);
            em.remove(managed);

            em.getTransaction().commit();
        }
    }

    public void deleteByPuuid(String puuid) {
        try (EntityManager em = emf.createEntityManager()) {
            em.getTransaction().begin();

            em.createQuery(
                            "DELETE FROM MatchPreview m WHERE m.puuid = :puuid"
                    )
                    .setParameter("puuid", puuid)
                    .executeUpdate();

            em.getTransaction().commit();
        }
    }
}
