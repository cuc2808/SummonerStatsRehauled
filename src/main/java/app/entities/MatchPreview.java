package app.entities;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Column;
import lombok.*;

@Entity
@IdClass(MatchPreviewId.class)
@Getter
@Setter
@ToString
@NoArgsConstructor
@AllArgsConstructor
public class MatchPreview {

    @Id
    private String matchId;

    @Id
    @Column(nullable = false)
    private String puuid;

    private String region;
    private String championId;
    private boolean win;
    private int kills;
    private int deaths;
    private int assists;
    private long gameDuration;
    private long gameCreation;
}
