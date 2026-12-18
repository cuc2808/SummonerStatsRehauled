package app.entities;

import lombok.*;
import java.io.Serializable;

@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class MatchParticipantId implements Serializable {
    private String matchId;
    private String puuid;
}
