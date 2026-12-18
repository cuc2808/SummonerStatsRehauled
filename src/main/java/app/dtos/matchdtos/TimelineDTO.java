package app.dtos.matchdtos;

import java.util.List;

/** Frame measurements are nullable. Differences always mean blue minus red. */
public record TimelineDTO(String matchId, List<Participant> participants, List<Point> points,
                          List<Event> events, Event firstBlood) {
    public record Participant(int id, String puuid, int teamId, String champion, String gameName, String tagLine) {}
    public record Point(long timestamp, Long blueGold, Long redGold, Long goldDifference,
                        Long blueXp, Long redXp, Long xpDifference, long blueKills, long redKills) {}
    public record Event(long timestamp, String type, Integer actorId, Integer victimId, Integer teamId,
                        Integer itemId, Integer beforeId, Integer afterId, Integer skillSlot,
                        String detail, List<Integer> assistingIds) {}
}
