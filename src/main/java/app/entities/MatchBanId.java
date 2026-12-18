package app.entities;

import lombok.*;
import java.io.Serializable;

@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class MatchBanId implements Serializable {
    private String matchId;
    private Integer teamId;
    private Integer pickTurn;
}
