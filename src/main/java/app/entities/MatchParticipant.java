package app.entities;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "match_participant", indexes = {@Index(name = "match_participant_player_idx", columnList = "puuid,match_id"), @Index(name = "match_participant_champion_idx", columnList = "champion_id,team_position,match_id")})
@IdClass(MatchParticipantId.class)
@Getter
@Setter
@NoArgsConstructor
public class MatchParticipant {
    @Id
    @Column(name = "match_id", nullable = false)
    private String matchId;
    @Id
    @Column(name = "puuid", nullable = false)
    private String puuid;
    @Column(name = "participant_id")
    private Integer participantId;
    @Column(name = "champion_id")
    private Integer championId;
    @Column(name = "champion_name")
    private String championName;
    @Column(name = "team_id")
    private Integer teamId;
    @Column(name = "team_position")
    private String teamPosition;
    @Column(name = "win")
    private Boolean win;
    @Column(name = "kills")
    private Integer kills;
    @Column(name = "deaths")
    private Integer deaths;
    @Column(name = "assists")
    private Integer assists;
    @Column(name = "lane_minions")
    private Integer laneMinions;
    @Column(name = "neutral_minions")
    private Integer neutralMinions;
    @Column(name = "gold_earned")
    private Integer goldEarned;
    @Column(name = "damage_to_champions")
    private Integer damageToChampions;
    @Column(name = "damage_taken")
    private Integer damageTaken;
    @Column(name = "vision_score")
    private Integer visionScore;
    @Column(name = "wards_placed")
    private Integer wardsPlaced;
    @Column(name = "wards_killed")
    private Integer wardsKilled;
    @Column(name = "early_surrender")
    private Boolean earlySurrender;
}
