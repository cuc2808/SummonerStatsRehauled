package app.entities;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "match_record", indexes = {@Index(name = "match_record_filter_idx", columnList = "queue_id,patch,game_creation")})
@Getter
@Setter
@NoArgsConstructor
public class MatchRecord {
    @Id
    @Column(name = "match_id", nullable = false)
    private String matchId;
    @Column(name = "platform_id")
    private String platformId;
    @Column(name = "queue_id")
    private Integer queueId;
    @Column(name = "game_mode")
    private String gameMode;
    @Column(name = "patch")
    private String patch;
    @Column(name = "game_creation")
    private Long gameCreation;
    @Column(name = "game_duration")
    private Long gameDuration;
    @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.JSON)
    @Column(name = "details")
    private String detailsJson;
}
