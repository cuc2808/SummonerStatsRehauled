package app.entities;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "match_ban", indexes = {@Index(name = "match_ban_champion_idx", columnList = "champion_id,match_id")})
@IdClass(MatchBanId.class)
@Getter
@Setter
@NoArgsConstructor
public class MatchBan {
    @Id
    @Column(name = "match_id", nullable = false)
    private String matchId;
    @Id
    @Column(name = "team_id", nullable = false)
    private Integer teamId;
    @Id
    @Column(name = "pick_turn", nullable = false)
    private Integer pickTurn;
    @Column(name = "champion_id")
    private Integer championId;
}
