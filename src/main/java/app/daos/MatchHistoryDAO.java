package app.daos;

import app.config.HibernateConfig;
import app.entities.MatchRecord;
import jakarta.persistence.EntityManagerFactory;
import java.util.*;
import app.service.MatchHistoryFilter;
import java.util.function.Supplier;

public class MatchHistoryDAO {
    private final Supplier<EntityManagerFactory> factory;
    public MatchHistoryDAO() { this(HibernateConfig::getEntityManagerFactory); }
    public MatchHistoryDAO(Supplier<EntityManagerFactory> factory) { this.factory = factory; }
    public List<MatchRecord> page(String puuid, int offset, int limit) {
        return page(puuid, MatchHistoryFilter.parse(Map.of("offset",List.of(""+offset),"limit",List.of(""+limit))));
    }
    public List<MatchRecord> page(String puuid, MatchHistoryFilter filter) {
        try (var em = factory.get().createEntityManager()) {
            var f = filter.selection();
            Map<String,Object> parameters = new LinkedHashMap<>();
            parameters.put("puuid",puuid);
            StringBuilder where = new StringBuilder("SELECT m FROM MatchRecord m, MatchParticipant p WHERE p.matchId=m.matchId AND p.puuid=:puuid");
            add(where,parameters,"m.queueId=:queue","queue",filter.filterQueue()?f.queueId():null);
            add(where,parameters,"lower(m.platformId)=:region","region",f.region());
            add(where,parameters,"m.patch=:patch","patch",f.patch());
            add(where,parameters,"m.gameMode=:mode","mode",f.gameMode());
            add(where,parameters,"p.teamPosition=:role","role",f.role());
            add(where,parameters,"p.championId=(SELECT c.key FROM Champion c WHERE c.id=:champion)","champion",f.champion());
            add(where,parameters,"m.gameCreation>=:fromTime","fromTime",f.from());
            add(where,parameters,"m.gameCreation<:toTime","toTime",f.to());
            String order = switch (filter.sort()) {
                case "oldest" -> "m.gameCreation ASC,m.matchId ASC";
                case "duration" -> "m.gameDuration DESC NULLS LAST,m.gameCreation DESC,m.matchId DESC";
                case "kills" -> "p.kills DESC NULLS LAST,m.gameCreation DESC,m.matchId DESC";
                default -> "m.gameCreation DESC,m.matchId DESC";
            };
            var query = em.createQuery(where+" ORDER BY "+order,MatchRecord.class);
            parameters.forEach(query::setParameter);
            return query.setFirstResult(filter.offset()).setMaxResults(filter.limit()+1).getResultList();
        }
    }
    private void add(StringBuilder sql, Map<String,Object> parameters, String clause, String key, Object value) {
        if (value != null) { sql.append(" AND ").append(clause); parameters.put(key,value); }
    }
}
